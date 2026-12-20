import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { TradeThumb } from '../components/kit';
import { Button, Field, Icon, Pill, Screen, Section, Txt } from '../components/ui';
import { CATEGORIES, CATEGORY_GROUPS } from '../data/categories';
import { tradeInfo } from '../data/tradeInfo';
import { findTrades } from '../domain/tradeSearch';
import { space, useTheme } from '../theme';

export default function Categories() {
  const { c } = useTheme();
  const [q, setQ] = useState('');
  // Name matches first, then plain descriptions ("someone that repairs TVs").
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return CATEGORIES;
    const ids = new Set([...CATEGORIES.filter((x) => x.name.toLowerCase().includes(t)).map((x) => x.id), ...findTrades(t, 12).map((m) => m.categoryId)]);
    return CATEGORIES.filter((x) => ids.has(x.id));
  }, [q]);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Screen title="All services" subtitle={`${CATEGORIES.length} verified trades`}>
      <Field placeholder="Search, or say what you need done" value={q} onChangeText={setQ} />
      {CATEGORY_GROUPS.map((g) => {
        const items = list.filter((x) => x.group === g);
        if (!items.length) return null;
        return (
          <Section key={g} title={g} style={{ marginTop: 8 }}>
            <View>
              {items.map((cat) => (
                <View key={cat.id} style={{ borderBottomWidth: 1, borderBottomColor: c.border }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={cat.name}
                    accessibilityState={{ expanded: open === cat.id }}
                    onPress={() => setOpen(open === cat.id ? null : cat.id)}
                    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 10, opacity: pressed ? 0.7 : 1 })}
                  >
                    <TradeThumb categoryId={cat.id} size={52} />
                    <View style={{ flex: 1 }}>
                      <Txt v="bodyStrong">{cat.name}</Txt>
                      <Txt v="small" muted numberOfLines={open === cat.id ? undefined : 1}>
                        {tradeInfo(cat.id)?.description}
                      </Txt>
                    </View>
                    <Icon name={open === cat.id ? 'chevron-up' : 'chevron-down'} size={18} color={c.textMuted} />
                  </Pressable>
                  {open === cat.id ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingBottom: space.md, paddingLeft: 52 + space.md }}>
                      {cat.risk === 'high' ? <Pill label="Extra checks" tone="warning" /> : null}
                      {cat.multiJobFriendly ? <Pill label="Same-day slots" tone="info" /> : null}
                      <View style={{ flex: 1 }} />
                      <Button small full={false} title="See pros" icon="arrow-forward" onPress={() => router.push({ pathname: '/search', params: { categoryId: cat.id } })} />
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
          </Section>
        );
      })}
    </Screen>
  );
}
