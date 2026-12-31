import { router } from 'expo-router';
import React from 'react';
import { Platform, Pressable, View } from 'react-native';
import { space, useTheme } from '../theme';
import { Logo } from './Logo';
import { Txt } from './ui';

const COLUMNS: [string, [string, string][]][] = [
  ['Book', [['All services', '/categories'], ['Packages', '/packages'], ['All artisans', '/artisans'], ['Sleek Services', '/shop']]],
  ['Trust', [['How Sleek protects you', '/guarantee'], ['Trust & safety', '/trust-safety'], ['Help', '/help']]],
  ['Legal', [['Terms', '/policies/terms'], ['Privacy Policy', '/policies/privacy']]],
];

/** The web app's footer (wide screens only): Sleek on the left, "by Me AI" on the right, links between. */
export function WebFooter() {
  const { c } = useTheme();
  return (
    <View style={{ marginTop: 56, paddingTop: space.xl, paddingBottom: space.lg, borderTopWidth: 1, borderTopColor: c.border }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 40 }}>
        <View style={{ maxWidth: 280 }}>
          <Logo height={26} />
          <Txt v="small" muted style={{ marginTop: space.sm, lineHeight: 20 }}>
            Verified artisans in Lagos and Abuja. The money is protected until you approve the work.
          </Txt>
        </View>
        <View style={{ flexDirection: 'row', gap: 64 }}>
          {COLUMNS.map(([title, links]) => (
            <View key={title} style={{ gap: 10 }}>
              <Txt v="small" style={{ fontWeight: '700' }}>
                {title}
              </Txt>
              {links.map(([label, to]) => (
                <Pressable key={label} accessibilityRole="link" onPress={() => router.push(to as never)}>
                  <Txt v="small" muted>
                    {label}
                  </Txt>
                </Pressable>
              ))}
            </View>
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.xl }}>
        <Txt v="tiny" muted>
          © 2026 Sleek
        </Txt>
        <Txt color={c.textMuted} style={{ fontFamily: Platform.OS === 'web' ? 'Georgia, "Times New Roman", serif' : undefined, fontStyle: 'italic', fontWeight: '600', fontSize: 14 }}>
          by Me AI
        </Txt>
      </View>
    </View>
  );
}
