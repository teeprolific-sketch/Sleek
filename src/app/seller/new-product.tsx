import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { Select } from '../../components/Select';
import React, { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { showMessage } from '../../components/domain';
import { Banner, Button, Field, Icon, Row, Screen, Txt } from '../../components/ui';
import { useStore } from '../../store';
import { radius, space, useTheme } from '../../theme';

const GROUPS = { product: ['Tools', 'Materials', 'Parts', 'Supplies'], rental: ['Vehicles', 'Power', 'Events', 'Media', 'Construction'] };

export default function NewProduct() {
  const { c } = useTheme();
  const addProduct = useStore((s) => s.addProduct);
  const [photo, setPhoto] = useState<string | undefined>();
  const [kind, setKind] = useState<'product' | 'rental'>('product');
  const [name, setName] = useState('');
  const [group, setGroup] = useState(GROUPS.product[0]);
  const [price, setPrice] = useState('');
  const [unit, setUnit] = useState('');
  const [stock, setStock] = useState('');
  const [deposit, setDeposit] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const getPhoto = async (camera: boolean) => {
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return showMessage('Camera not allowed', 'Allow the camera in your phone settings, or choose a photo instead.');
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [4, 3], quality: 0.8 };
    const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!res.canceled && res.assets?.[0]) setPhoto(res.assets[0].uri);
  };

  const save = () => {
    const r = addProduct({ kind, name, group, price: Number(price.replace(/\D/g, '')), unit, stock: Number(stock.replace(/\D/g, '')), description, deposit: Number(deposit.replace(/\D/g, '')) || undefined, photo });
    if (!r.ok) return setError(r.error);
    router.back();
  };

  return (
    <Screen title="New listing" footer={<Button title="Publish to Sleek Services" icon="cloud-upload-outline" onPress={save} />}>
      <Pressable onPress={() => getPhoto(false)} accessibilityRole="button" accessibilityLabel={photo ? 'Change the photo' : 'Add a photo of the item'} style={{ height: 180, borderRadius: radius.lg, overflow: 'hidden', borderWidth: photo ? 0 : 1.5, borderStyle: 'dashed', borderColor: c.border, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center', marginBottom: space.sm }}>
        {photo ? (
          <Image source={{ uri: photo }} resizeMode="cover" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        ) : (
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Icon name="image-outline" size={30} color={c.textMuted} />
            <Txt v="bodyStrong">Add a photo of the item</Txt>
            <Txt v="small" muted>Clear, in good light, the item itself</Txt>
          </View>
        )}
      </Pressable>
      <Row gap={space.sm} style={{ marginBottom: space.md }}>
        <Button small variant="secondary" icon="camera-outline" title="Take a photo" onPress={() => getPhoto(true)} style={{ flex: 1 }} />
        <Button small variant="secondary" icon="images-outline" title={photo ? 'Change photo' : 'Choose a photo'} onPress={() => getPhoto(false)} style={{ flex: 1 }} />
      </Row>
      <Select options={[{ value: 'product', label: 'Product' }, { value: 'rental', label: 'Rental' }]} value={kind} onChange={(k) => { setKind(k); setGroup(GROUPS[k][0]); }} />
      <Field label="Name" value={name} onChangeText={setName} placeholder={kind === 'rental' ? 'e.g. 10kVA generator' : 'e.g. Toyota brake pads'} style={{ marginTop: space.md }} />
      <Select label="Category" options={GROUPS[kind]} value={group} onChange={setGroup} />
      <Row gap={space.sm}>
        <View style={{ flex: 1 }}>
          <Field label={kind === 'rental' ? 'Price per day (₦)' : 'Price (₦)'} value={price} onChangeText={setPrice} keyboardType="number-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Unit" value={unit} onChangeText={setUnit} placeholder={kind === 'rental' ? 'day' : 'each'} />
        </View>
      </Row>
      <Row gap={space.sm}>
        <View style={{ flex: 1 }}>
          <Field label={kind === 'rental' ? 'Units available' : 'Stock'} value={stock} onChangeText={setStock} keyboardType="number-pad" />
        </View>
        {kind === 'rental' ? (
          <View style={{ flex: 1 }}>
            <Field label="Refundable deposit (₦)" value={deposit} onChangeText={setDeposit} keyboardType="number-pad" />
          </View>
        ) : null}
      </Row>
      <Field label="Description" multiline value={description} onChangeText={setDescription} placeholder="Condition, sizes, what’s included." error={error} />
      <Banner tone="primary" icon="shield-checkmark-outline" body="Listings are checked automatically. Phone numbers, emails, links and handles are not allowed. Customers pay through Sleek and a Sleek rider delivers." />
    </Screen>
  );
}
