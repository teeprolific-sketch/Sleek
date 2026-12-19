import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { TradeThumb } from '../components/kit';
import { Field, Icon, Pill, Screen, Section, Txt } from '../components/ui';
import { CATEGORIES, CATEGORY_GROUPS } from '../data/categories';
import { space, useTheme } from '../theme';

export default function Categories() {
  const { c } = useTheme();
  const [q, setQ] = useState('');
  const list = useMemo(() => CATEGORIES.filter((x) => x.name.toLowerCase().includes(q.trim().toLowerCase())), [q]);
  return (
    <Screen title="All services" subtitle={`${CATEGORIES.length} verified trades`}>
      <Field placeholder="Search trades" value={q} onChangeText={setQ} />
      {CATEGORY_GROUPS.map((g) => {
        const items = list.filter((x) => x.group === g);
        if (!items.length) return null;
        return (
          <Section key={g} title={g} style={{ marginTop: 8 }}>
            <View>
              {items.map((cat) => (
                <Pressable
                  key={cat.id}
                  accessibilityRole="button"
                  accessibilityLabel={cat.name}
                  onPress={() => router.push({ pathname: '/search', params: { categoryId: cat.id } })}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.border, opacity: pressed ? 0.7 : 1 })}
                >
                  <TradeThumb categoryId={cat.id} size={52} />
                  <View style={{ flex: 1 }}>
                    <Txt v="bodyStrong">{cat.name}</Txt>
                    {cat.multiJobFriendly ? (
                      <Txt v="small" muted>
                        Quick jobs · same-day slots
                      </Txt>
                    ) : null}
                  </View>
                  {cat.risk === 'high' ? <Pill label="Extra checks" tone="warning" /> : <Icon name="chevron-forward" size={18} color={c.textMuted} />}
                </Pressable>
              ))}
            </View>
          </Section>
        );
      })}
    </Screen>
  );
}
