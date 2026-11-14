import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { cacheRemoteFood, getFoodByBarcode } from '../data/repos/foodRepo';
import { lookupBarcode } from '../services/foodApis';
import { Body, Button, Card, Title } from '../ui/components';

type Status = { kind: 'scanning' } | { kind: 'looking'; code: string } | { kind: 'notFound'; code: string } | { kind: 'error'; code: string; message: string };

/**
 * Barcode scanner. Lookup order: foods already on the phone → Open Food Facts → offer to create
 * a custom food with the barcode pre-filled.
 */
export default function Scan() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ meal?: string; date?: string; pick?: string }>();
  const [permission, requestPermission] = useCameraPermissions();
  const [status, setStatus] = useState<Status>({ kind: 'scanning' });
  const busy = useRef(false);

  async function onScanned(result: BarcodeScanningResult) {
    if (busy.current) return;
    busy.current = true;
    const code = result.data.trim();
    setStatus({ kind: 'looking', code });
    try {
      let food = await getFoodByBarcode(db, code);
      if (!food) {
        const remote = await lookupBarcode(code);
        if (remote) {
          food = await cacheRemoteFood(db, remote.source, remote.remoteId, {
            name: remote.name,
            brand: remote.brand,
            barcode: remote.barcode,
            per100g: remote.per100g,
            servings: remote.servings,
            dietTag: remote.dietTag ?? 'veg',
          });
        }
      }
      if (!food) {
        setStatus({ kind: 'notFound', code });
        return;
      }
      router.dismissTo({
        pathname: '/add-food',
        params: { foodId: food.id, meal: params.meal ?? '', date: params.date ?? '', pick: params.pick ?? '' },
      });
    } catch (e) {
      setStatus({ kind: 'error', code, message: (e as Error).message });
    }
  }

  function rescan() {
    busy.current = false;
    setStatus({ kind: 'scanning' });
  }

  if (!permission) return <ActivityIndicator style={{ marginTop: 40 }} />;
  if (!permission.granted) {
    return (
      <View style={{ padding: 16 }}>
        <Card>
          <Title>Camera access needed</Title>
          <Body muted style={{ marginBottom: 12 }}>
            DietTracker uses the camera only to read food barcodes. Nothing is recorded or uploaded.
          </Body>
          <Button title="Allow camera" onPress={requestPermission} />
        </Card>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
        onBarcodeScanned={status.kind === 'scanning' ? onScanned : undefined}
      />
      <View style={{ position: 'absolute', left: 16, right: 16, bottom: 32 }}>
        <Card>
          {status.kind === 'scanning' && <Body>Point the camera at the barcode on the packet.</Body>}
          {status.kind === 'looking' && (
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <ActivityIndicator />
              <Body>Looking up {status.code}…</Body>
            </View>
          )}
          {status.kind === 'notFound' && (
            <>
              <Title>Not found</Title>
              <Body muted style={{ marginBottom: 12 }}>
                {status.code} isn&apos;t in Open Food Facts yet. Enter the label values once and it&apos;s saved for next time.
              </Body>
              <Button
                title="Create food from label"
                onPress={() =>
                  router.replace({
                    pathname: '/custom-food',
                    params: { barcode: status.code, meal: params.meal ?? '', date: params.date ?? '', pick: params.pick ?? '' },
                  })
                }
              />
              <View style={{ height: 8 }} />
              <Button title="Scan again" variant="secondary" onPress={rescan} />
            </>
          )}
          {status.kind === 'error' && (
            <>
              <Title>Couldn&apos;t look it up</Title>
              <Body muted style={{ marginBottom: 12 }}>{status.message}</Body>
              <Button title="Try again" onPress={rescan} />
            </>
          )}
        </Card>
      </View>
    </View>
  );
}
