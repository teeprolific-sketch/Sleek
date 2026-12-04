import React from 'react';
import { Image, View } from 'react-native';
import { cleanIdNumber, ID_COUNTRIES, idType, idTypesFor, type IdTypeId } from '../domain/idDocuments';
import { radius, space, useTheme } from '../theme';
import { requestCapture } from '../utils/captureBus';
import { Select } from './Select';
import { Banner, Button, Field, Txt } from './ui';

export interface IdFormValue {
  country: string;
  idType: IdTypeId;
  name: string;
  number: string;
  docPhotoUri: string;
}

export const emptyIdForm = (name = ''): IdFormValue => ({ country: 'Nigeria', idType: 'ng_nin', name, number: '', docPhotoUri: '' });

/** Country → ID type → name → number → photo of the physical document. Used by everyone who verifies. */
export function IdForm({ value, onChange, nameLabel = 'Full name exactly as on the ID', error }: { value: IdFormValue; onChange: (v: IdFormValue) => void; nameLabel?: string; error?: string | null }) {
  const { c } = useTheme();
  const t = idType(value.idType);
  const set = (p: Partial<IdFormValue>) => onChange({ ...value, ...p });
  return (
    <View>
      <Select label="Country that issued your ID" options={ID_COUNTRIES} value={value.country} onChange={(country) => set({ country, idType: idTypesFor(country)[0].id, number: '' })} />
      <Select label="ID type" options={idTypesFor(value.country).map((x) => ({ value: x.id, label: x.label, hint: `Checked with ${x.authority}` }))} value={value.idType} onChange={(id) => set({ idType: id, number: '' })} />
      <Field label={nameLabel} value={value.name} onChangeText={(name) => set({ name })} autoCapitalize="words" />
      <Field
        label={t.numberLabel}
        value={value.number}
        onChangeText={(n) => set({ number: value.idType === 'ng_nin' ? n.replace(/\D/g, '').slice(0, 11) : cleanIdNumber(n).slice(0, 22) })}
        keyboardType={value.idType === 'ng_nin' ? 'number-pad' : 'default'}
        autoCapitalize="characters"
        placeholder={t.placeholder}
        hint={t.hint}
        secureTextEntry={value.idType === 'ng_nin'}
      />
      <Txt v="small" style={{ fontWeight: '600', marginBottom: 6 }}>
        Photo of the physical {value.idType.includes('passport') ? 'passport (photo page)' : 'card'}
      </Txt>
      {value.docPhotoUri ? (
        <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center', marginBottom: space.md }}>
          <Image source={{ uri: value.docPhotoUri }} style={{ width: 96, height: 64, borderRadius: radius.sm, backgroundColor: c.surface }} />
          <View style={{ flex: 1 }}>
            <Txt v="small">Photo taken. It’s checked for screens, scans and photocopies when you submit.</Txt>
            <Button small variant="ghost" title="Retake" onPress={() => requestCapture('id_document', (uri) => set({ docPhotoUri: uri }))} />
          </View>
        </View>
      ) : (
        <Button variant="secondary" icon="camera-outline" title="Take a photo of the ID" style={{ marginBottom: space.sm }} onPress={() => requestCapture('id_document', (uri) => set({ docPhotoUri: uri }))} />
      )}
      <Banner tone="warning" icon="card-outline" body="Photograph the real card or passport (the hard copy). Photos of a phone or computer screen, scans and photocopies are refused." />
      {error ? (
        <Txt v="small" color={c.danger} style={{ marginTop: space.sm }}>
          {error}
        </Txt>
      ) : null}
    </View>
  );
}

export function idFormProblem(v: IdFormValue): string | null {
  if (v.name.trim().split(/\s+/).length < 2) return 'Enter your full name exactly as it appears on the ID.';
  if (!v.number.trim()) return `Enter your ${idType(v.idType).numberLabel.toLowerCase()}.`;
  if (!v.docPhotoUri) return 'Take a photo of the physical ID.';
  return null;
}
