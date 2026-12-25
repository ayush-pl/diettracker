import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { FlatList, View } from 'react-native';
import { myFoods, type Food } from '../data/repos/foodRepo';
import { Body, Button, styles } from '../ui/components';
import { FoodRow } from '../ui/FoodRow';

/** Manage described dishes, recipes and custom foods. */
export default function MyFoods() {
  const db = useSQLiteContext();
  const [foods, setFoods] = useState<Food[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      myFoods(db).then(setFoods);
    }, [db]),
  );
  const edit = (f: Food) =>
    router.push({ pathname: f.source === 'recipe' ? '/recipe' : f.estimate ? '/home-dish' : '/custom-food', params: { id: f.id } });

  return (
    <FlatList
      contentContainerStyle={styles.screen}
      data={foods ?? []}
      keyExtractor={(f) => f.id}
      ListHeaderComponent={
        <View style={{ gap: 8, marginBottom: 12 }}>
          <Button title="Describe a home dish" icon="restaurant-outline" onPress={() => router.push({ pathname: '/home-dish', params: { manage: '1' } })} />
          <View style={[styles.row, { gap: 8 }]}>
            <View style={{ flex: 1 }}>
              <Button title="Recipe" icon="add" variant="secondary" onPress={() => router.push('/recipe')} />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="From a label" icon="add" variant="secondary" onPress={() => router.push({ pathname: '/custom-food', params: { manage: '1' } })} />
            </View>
          </View>
        </View>
      }
      ListEmptyComponent={foods ? <Body muted>Dishes and recipes you add are kept here, ready to log again.</Body> : undefined}
      renderItem={({ item }) => <FoodRow food={item} onPress={() => edit(item)} />}
    />
  );
}
