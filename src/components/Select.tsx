import React, { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CATEGORIES } from '../data/categories';
import { CITY_NAMES, areasIn, citiesIn, cityInfo, STATES, stateLabel, stateOf } from '../data/locations';
import { radius, space, useSheet, useTheme } from '../theme';
import { Icon, Txt } from './ui';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  /** Shown under the label in the list. */
  hint?: string;
  /** Section heading this option sits under. */
  group?: string;
  icon?: string;
  /** Always shown, even when the search doesn't match (e.g. “Other”). */
  always?: boolean;
}

type Base<T extends string> = {
  label?: string;
  placeholder?: string;
  options: (SelectOption<T> | T)[];
  hint?: string;
  error?: string | null;
  disabled?: boolean;
  /** Adds “Other (type it)”: whatever is typed becomes the value. */
  allowCustom?: boolean;
  /** Show the search box. Default: on when there are more than 8 options. */
  searchable?: boolean;
  title?: string;
};

type SingleProps<T extends string> = Base<T> & { multiple?: false; value: T | '' | undefined; onChange: (v: T) => void };
type MultiProps<T extends string> = Base<T> & { multiple: true; value: T[]; onChange: (v: T[]) => void; max?: number };

const norm = <T extends string>(o: SelectOption<T> | T): SelectOption<T> => (typeof o === 'string' ? { value: o, label: o } : o);

/** The one way to pick something in Sleek: a dropdown that opens a searchable list. */
export function Select<T extends string>(props: SingleProps<T> | MultiProps<T>) {
  const { c } = useTheme();
  const sheet = useSheet();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [custom, setCustom] = useState('');
  const options = useMemo(() => props.options.map(norm), [props.options]);
  const searchable = props.searchable ?? options.length > 8;
  const selected = props.multiple ? props.value : props.value ? [props.value] : [];
  const display = selected.length ? selected.map((v) => options.find((o) => o.value === v)?.label ?? v).join(', ') : '';
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? options.filter((o) => o.always || `${o.label} ${o.hint ?? ''} ${o.group ?? ''}`.toLowerCase().includes(t)) : options;
  }, [options, q]);
  // Flatten into rows with group headers.
  const rows = useMemo(() => {
    const out: ({ kind: 'h'; label: string } | { kind: 'o'; o: SelectOption<T> })[] = [];
    let g: string | undefined;
    for (const o of filtered) {
      if (o.group && o.group !== g) {
        g = o.group;
        out.push({ kind: 'h', label: o.group });
      }
      out.push({ kind: 'o', o });
    }
    return out;
  }, [filtered]);

  const choose = (v: T) => {
    if (props.multiple) {
      const has = props.value.includes(v);
      const next = has ? props.value.filter((x) => x !== v) : props.max && props.value.length >= props.max ? props.value : [...props.value, v];
      props.onChange(next);
    } else {
      props.onChange(v);
      close();
    }
  };
  const close = () => {
    setOpen(false);
    setQ('');
    setCustom('');
  };

  return (
    <View style={{ marginBottom: space.md }}>
      {props.label ? (
        <Txt v="small" style={{ fontWeight: '600', marginBottom: 6 }}>
          {props.label}
        </Txt>
      ) : null}
      <Pressable
        accessibilityRole="combobox"
        accessibilityLabel={props.label ?? props.placeholder}
        accessibilityState={{ disabled: props.disabled, expanded: open }}
        disabled={props.disabled}
        onPress={() => setOpen(true)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: props.error ? c.danger : c.border, backgroundColor: c.surface, borderRadius: radius.md, paddingHorizontal: space.md, minHeight: 50, opacity: props.disabled ? 0.5 : 1 }}
      >
        <Txt style={{ flex: 1 }} color={display ? c.text : c.textMuted} numberOfLines={1}>
          {display || props.placeholder || 'Choose'}
        </Txt>
        <Icon name="chevron-down" size={18} color={c.textMuted} />
      </Pressable>
      {props.error ? (
        <Txt v="small" color={c.danger} style={{ marginTop: 4 }}>
          {props.error}
        </Txt>
      ) : props.hint ? (
        <Txt v="small" muted style={{ marginTop: 4 }}>
          {props.hint}
        </Txt>
      ) : null}

      <Modal visible={open} animationType="slide" onRequestClose={close} transparent>
        <View style={[{ flex: 1, backgroundColor: 'rgba(4,20,52,0.45)' }, sheet.backdrop]}>
          <SafeAreaView edges={['bottom']} style={[{ backgroundColor: c.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, maxHeight: '88%', minHeight: '45%' }, sheet.panel]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', padding: space.lg, paddingBottom: space.sm }}>
              <Txt v="h3" style={{ flex: 1 }}>
                {props.title ?? props.label ?? 'Choose'}
              </Txt>
              <Pressable onPress={close} hitSlop={10} accessibilityLabel={props.multiple ? 'Done' : 'Close'}>
                {props.multiple ? (
                  <Txt color={c.primary} style={{ fontWeight: '700' }}>
                    Done
                  </Txt>
                ) : (
                  <Icon name="close" size={24} color={c.textMuted} />
                )}
              </Pressable>
            </View>
            {searchable ? (
              <View style={{ paddingHorizontal: space.lg, paddingBottom: space.sm }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, borderRadius: radius.md, paddingHorizontal: space.md }}>
                  <Icon name="search" size={18} color={c.textMuted} />
                  <TextInput value={q} onChangeText={setQ} placeholder="Search" placeholderTextColor={c.textMuted} autoFocus style={{ flex: 1, minHeight: 44, color: c.text, fontSize: 16 }} />
                </View>
              </View>
            ) : null}
            <FlatList
              data={rows}
              keyExtractor={(r, i) => (r.kind === 'h' ? `h:${r.label}:${i}` : `o:${r.o.value}`)}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={30}
              contentContainerStyle={{ paddingBottom: space.lg }}
              ListEmptyComponent={
                <Txt muted style={{ padding: space.lg }}>
                  Nothing matches “{q}”.
                </Txt>
              }
              renderItem={({ item }) =>
                item.kind === 'h' ? (
                  <Txt v="small" muted style={{ paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: 4, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 }}>
                    {item.label}
                  </Txt>
                ) : (
                  <Pressable
                    accessibilityRole={props.multiple ? 'checkbox' : 'radio'}
                    accessibilityState={{ checked: selected.includes(item.o.value) }}
                    onPress={() => choose(item.o.value)}
                    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 13, backgroundColor: pressed ? c.surface : 'transparent' })}
                  >
                    {item.o.icon ? <Icon name={item.o.icon} size={20} color={c.primary} /> : null}
                    <View style={{ flex: 1 }}>
                      <Txt v={selected.includes(item.o.value) ? 'bodyStrong' : 'body'}>{item.o.label}</Txt>
                      {item.o.hint ? (
                        <Txt v="small" muted>
                          {item.o.hint}
                        </Txt>
                      ) : null}
                    </View>
                    {selected.includes(item.o.value) ? <Icon name={props.multiple ? 'checkbox' : 'checkmark'} size={20} color={c.primary} /> : props.multiple ? <Icon name="square-outline" size={20} color={c.textMuted} /> : null}
                  </Pressable>
                )
              }
              ListFooterComponent={
                props.allowCustom ? (
                  <View style={{ padding: space.lg, gap: 8 }}>
                    <Txt v="small" muted>
                      Not listed? Type it:
                    </Txt>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TextInput value={custom} onChangeText={setCustom} placeholder="Other" placeholderTextColor={c.textMuted} style={{ flex: 1, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, borderRadius: radius.md, paddingHorizontal: space.md, minHeight: 44, color: c.text, fontSize: 16 }} />
                      <Pressable
                        onPress={() => custom.trim().length > 1 && choose(custom.trim() as T)}
                        style={{ backgroundColor: c.primary, borderRadius: radius.md, paddingHorizontal: space.lg, justifyContent: 'center' }}
                        accessibilityRole="button"
                      >
                        <Txt color={c.primaryText} style={{ fontWeight: '700' }}>
                          Use
                        </Txt>
                      </Pressable>
                    </View>
                  </View>
                ) : undefined
              }
            />
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
}

/** State → City → Area, all dropdowns. Area allows “Other” for places not listed. */
export function LocationSelect({ city, area, onChange, cityLabel = 'City or town', areaLabel = 'Area', hideArea, error }: { city: string; area: string; onChange: (v: { city: string; area: string }) => void; cityLabel?: string; areaLabel?: string; hideArea?: boolean; error?: string | null }) {
  const state = cityInfo(city)?.state ?? '';
  const cities = state ? citiesIn(state) : [];
  const areas = city ? areasIn(city) : [];
  return (
    <>
      <Select
        label="State"
        placeholder="Choose your state"
        options={STATES.map((s) => ({ value: s, label: stateLabel(s) }))}
        value={state}
        onChange={(s) => {
          const first = citiesIn(s)[0];
          onChange({ city: first?.name ?? '', area: '' });
        }}
      />
      <Select label={cityLabel} placeholder="Choose a city" options={cities.map((x) => x.name)} value={city} disabled={!state} onChange={(cName) => onChange({ city: cName, area: '' })} />
      {hideArea ? null : <Select label={areaLabel} placeholder={areas.length ? 'Choose your area' : 'Type your area'} options={areas} value={area} allowCustom searchable disabled={!city} onChange={(a) => onChange({ city, area: a })} error={error} />}
    </>
  );
}

/** Every city, Lagos and Abuja first, with its state as the hint. For filters. */
export const CITY_OPTIONS: SelectOption[] = CITY_NAMES.map((n) => ({ value: n, label: n, hint: stateLabel(stateOf(n)) }));

/** Card / transfer / USSD, used wherever someone pays. */
export const PAY_OPTIONS: SelectOption<'card' | 'transfer' | 'ussd'>[] = [
  { value: 'card', label: 'Card', icon: 'card-outline' },
  { value: 'transfer', label: 'Bank transfer', icon: 'swap-horizontal-outline' },
  { value: 'ussd', label: 'USSD', icon: 'keypad-outline' },
];

/** Hours of the day as options ("7am", "1pm"...). */
export function hourOptions(hours: number[]): SelectOption[] {
  return hours.map((x) => ({ value: String(x), label: x === 0 ? '12am' : x < 12 ? `${x}am` : x === 12 ? '12pm' : `${x - 12}pm` }));
}

/** All 400 trades grouped by category, for trade dropdowns. */
export const TRADE_LIST: SelectOption[] = [...CATEGORIES].sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name)).map((x) => ({ value: x.id, label: x.name, group: x.group, icon: x.icon }));
