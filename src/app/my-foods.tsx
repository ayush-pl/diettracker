import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { myFoods, type Food } from '../data/repos/foodRepo';
import { fmt } from '../domain/nutrition';
import { SourceBadge } from '../ui/badges';
import { Body, Button, styles } from '../ui/components';
import { useColors } from '../ui/theme';

/** Manage custom foods and recipes. */
export default function MyFoods() {
  const db = useSQLiteContext();
  const c = useColors();
  const [foods, setFoods] = useState<Food[]>([]);

  useFocusEffect(
    useCallback(() => {
      myFoods(db).then(setFoods);
    }, [db]),
  );

  return (
    <FlatList
      contentContainerStyle={{ padding: 16, paddingBottom: 48 }}
      data={foods}
      keyExtractor={(f) => f.id}
      ListHeaderComponent={
        <View style={[styles.row, { gap: 8, marginBottom: 12 }]}>
          <View style={{ flex: 1 }}>
            <Button title="+ Recipe" onPress={() => router.push('/recipe')} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="+ Food" variant="secondary" onPress={() => router.push('/custom-food')} />
          </View>
        </View>
      }
      ListEmptyComponent={<Body muted>Foods and recipes you create show up here.</Body>}
      renderItem={({ item }) => (
        <Pressable
          onPress={() =>
            item.source === 'recipe'
              ? router.push({ pathname: '/recipe', params: { id: item.id } })
              : router.push({ pathname: '/custom-food', params: { id: item.id } })
          }
          style={{ paddingVertical: 12, borderBottomWidth: 0.5, borderColor: c.border }}
        >
          <View style={[styles.row, { gap: 6 }]}>
            <Body>{item.name}</Body>
            <SourceBadge source={item.source} />
          </View>
          <Body muted style={{ fontSize: 13 }}>
            {item.servings[0]
              ? `${fmt((item.per100g.kcal * item.servings[0].grams) / 100)} kcal per ${item.servings[0].name}`
              : `${fmt(item.per100g.kcal)} kcal / 100 g`}
          </Body>
        </Pressable>
      )}
    />
  );
}
