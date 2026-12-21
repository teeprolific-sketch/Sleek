import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { confirmAction, showMessage } from '../components/domain';
import { PinPicker } from '../components/PinPicker';
import type { LatLng } from '../components/pinTypes';
import { LocationSelect } from '../components/Select';
import { Banner, Button, Card, Field, Icon, IconButton, Pill, Row, Screen, Txt } from '../components/ui';
import { isPlaceholderAddress, MAX_ADDRESSES } from '../domain/address';
import { addressPoint } from '../domain/arrival';
import { stateOf } from '../data/locations';
import type { Address } from '../domain/types';
import { useCurrentUser, useStore } from '../store';
import { space, useTheme } from '../theme';

type Mode = { kind: 'list' } | { kind: 'edit'; index: number | null } | { kind: 'pin'; index: number };

const blank = (city = 'Lagos'): Address => ({ label: '', line1: '', area: '', city, state: stateOf(city) });

/** Saved addresses: add or edit them, and pin the exact door so artisans find the right gate. */
export default function Addresses() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ pin?: string; edit?: string }>();
  const user = useCurrentUser();
  const saveAddress = useStore((s) => s.saveAddress);
  const removeAddress = useStore((s) => s.removeAddress);
  const pinAddress = useStore((s) => s.pinAddress);
  const list = user?.role === 'customer' ? user.addresses : [];
  const first: Mode = params.pin != null && list[+params.pin] ? { kind: 'pin', index: +params.pin } : params.edit != null && list[+params.edit] ? { kind: 'edit', index: +params.edit } : { kind: 'list' };
  const [mode, setMode] = useState<Mode>(first);
  const [draft, setDraft] = useState<Address>(() => (first.kind === 'edit' && first.index != null ? { ...list[first.index], line1: isPlaceholderAddress(list[first.index]) ? '' : list[first.index].line1 } : blank(list[0]?.city)));
  const [pin, setPin] = useState<LatLng | null>(() => (first.kind === 'pin' && list[first.index].lat != null ? { lat: list[first.index].lat!, lng: list[first.index].lng! } : null));

  if (user?.role !== 'customer') return <Screen title="Saved addresses"><Txt muted>Only customers save addresses.</Txt></Screen>;

  const edit = (index: number | null) => {
    const a = index == null ? blank(list[0]?.city) : list[index];
    setDraft({ ...a, line1: isPlaceholderAddress(a) ? '' : a.line1 });
    setMode({ kind: 'edit', index });
  };
  const openPin = (index: number) => {
    const a = list[index];
    setPin(a.lat != null && a.lng != null ? { lat: a.lat, lng: a.lng } : null);
    setMode({ kind: 'pin', index });
  };

  if (mode.kind === 'edit') {
    const save = () => {
      const r = saveAddress(mode.index, { ...draft, state: stateOf(draft.city) });
      if (!r.ok) return showMessage('Not saved', r.error);
      // A new or moved address has no pin yet: go straight to pinning the door.
      const saved = useStore.getState().customers.find((x) => x.id === user.id)?.addresses[r.value];
      if (saved && saved.lat == null) openPin(r.value);
      else setMode({ kind: 'list' });
    };
    return (
      <Screen title={mode.index == null ? 'New address' : 'Edit address'} footer={<Button title="Save address" icon="checkmark-circle" onPress={save} />}>
        <Field label="Name it" placeholder="Home, Office, Mum’s place" value={draft.label} onChangeText={(t) => setDraft({ ...draft, label: t })} maxLength={20} />
        <Field label="House number and street" placeholder="12 Adeola Odeku Street" value={draft.line1} onChangeText={(t) => setDraft({ ...draft, line1: t })} maxLength={120} />
        <LocationSelect city={draft.city} area={draft.area} onChange={(v) => setDraft({ ...draft, city: v.city, area: v.area, state: stateOf(v.city) })} />
        <Field label="Landmark (optional)" placeholder="Blue gate opposite the pharmacy" value={draft.landmark ?? ''} onChangeText={(t) => setDraft({ ...draft, landmark: t })} maxLength={80} />
        <Txt v="small" muted>
          Next, you’ll pin the exact door on the map.
        </Txt>
      </Screen>
    );
  }

  if (mode.kind === 'pin') {
    const a = list[mode.index];
    const near = addressPoint(a);
    const start = near ? { lat: near.point[0], lng: near.point[1] } : { lat: 6.45, lng: 3.4 };
    const save = (p: LatLng | null) => {
      const r = pinAddress(mode.index, p);
      if (!r.ok) return showMessage('Pin not saved', r.error);
      setMode({ kind: 'list' });
    };
    return (
      <Screen
        title="Pin your door"
        subtitle={`${a.label} · ${a.line1}`}
        footer={
          <View style={{ gap: space.sm }}>
            <Button title="Save this spot" icon="location" disabled={!pin} onPress={() => save(pin)} />
            {a.lat != null ? <Button variant="ghost" title="Remove the pin" onPress={() => save(null)} /> : null}
          </View>
        }
      >
        <View style={{ gap: space.md }}>
          <PinPicker start={pin ?? start} value={pin} onChange={setPin} />
          <Txt v="small" muted>
            Put the pin on your gate or front door. Artisans can only check in within 200 m of it, so nobody can claim they came when they didn’t.
          </Txt>
        </View>
      </Screen>
    );
  }

  return (
    <Screen title="Saved addresses" footer={list.length < MAX_ADDRESSES ? <Button variant="secondary" title="Add an address" icon="add" onPress={() => edit(null)} /> : undefined}>
      <View style={{ gap: space.md }}>
        {list.map((a, i) => {
          const empty = isPlaceholderAddress(a);
          const pinned = a.lat != null && a.lng != null;
          return (
            <Card key={`${a.label}-${i}`} style={{ gap: space.sm }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Row gap={space.sm} style={{ flex: 1 }}>
                  <Icon name={a.label.toLowerCase() === 'home' ? 'home-outline' : 'business-outline'} size={18} color={c.primaryStrong} />
                  <Txt v="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                    {a.label}
                  </Txt>
                </Row>
                {empty ? null : <Pill tone={pinned ? 'success' : 'warning'} icon={pinned ? 'location' : 'location-outline'} label={pinned ? 'Door pinned' : 'No pin'} />}
              </Row>
              {empty ? (
                <Txt v="small" muted>
                  Add your street so artisans know where to come.
                </Txt>
              ) : (
                <Txt v="small" muted>
                  {[a.line1, a.area, a.city].filter(Boolean).join(', ')}
                  {a.landmark ? `\n${a.landmark}` : ''}
                </Txt>
              )}
              <Row gap={space.sm}>
                <View style={{ flex: 1 }}>
                  <Button small variant="secondary" title={empty ? 'Add street' : 'Edit'} onPress={() => edit(i)} />
                </View>
                {empty ? null : (
                  <View style={{ flex: 1 }}>
                    <Button small variant="secondary" icon="location-outline" title={pinned ? 'Move pin' : 'Pin my door'} onPress={() => openPin(i)} />
                  </View>
                )}
                {list.length > 1 ? (
                  <IconButton
                    icon="trash-outline"
                    label={`Remove ${a.label}`}
                    onPress={() =>
                      confirmAction(`Remove ${a.label}?`, 'Jobs you already paid for keep their address.', 'Remove', () => {
                        const r = removeAddress(i);
                        if (!r.ok) showMessage('Not removed', r.error);
                      }, true)
                    }
                  />
                ) : null}
              </Row>
            </Card>
          );
        })}
        <Banner tone="primary" icon="lock-closed-outline" body="Your address and pin are only shared with an artisan after you pay into Sleek Protect Pay for a job." />
      </View>
    </Screen>
  );
}
