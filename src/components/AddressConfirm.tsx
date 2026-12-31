import React from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { radius, space, useSheet, useTheme } from '../theme';
import { Button, Icon, Row, Txt } from './ui';

export interface ConfirmAddress {
  /** Who receives it / where the work happens: "You", "Femi Ogunleye (your artisan)". */
  who: string;
  /** Short label, e.g. "Home". */
  label?: string;
  /** Full address, one line per part. */
  lines: string[];
}

/**
 * "Is this the right address?" Shown before every payment or request that uses an
 * address, so nothing goes to the wrong place: deliveries, and the address shared
 * with the artisan for a job. The customer confirms, or goes back to change it.
 */
export function AddressConfirm({
  visible,
  title,
  address,
  note,
  confirmLabel,
  onConfirm,
  onChange,
  onClose,
  children,
  confirmDisabled,
}: {
  visible: boolean;
  title: string;
  address: ConfirmAddress | null;
  note?: string;
  confirmLabel: string;
  onConfirm: () => void;
  /** Go back and change the address. */
  onChange: () => void;
  onClose: () => void;
  /** Extra questions under the address, e.g. who meets the artisan. */
  children?: React.ReactNode;
  confirmDisabled?: boolean;
}) {
  const { c } = useTheme();
  const sheet = useSheet();
  return (
    <Modal visible={visible && !!address} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} accessibilityLabel="Close" style={[{ flex: 1, backgroundColor: 'rgba(5,18,45,0.55)' }, sheet.backdrop]}>
        <Pressable onPress={() => undefined} style={[{ backgroundColor: c.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, maxHeight: '92%' }, sheet.panel]}>
          <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: space.xl, gap: space.md }} keyboardShouldPersistTaps="handled">
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: c.border }} />
          <Txt v="h2">{title}</Txt>
          {address ? (
            <Row gap={space.md} style={{ alignItems: 'flex-start', padding: space.md, borderRadius: radius.lg, borderWidth: 1.5, borderColor: c.primary, backgroundColor: c.primarySoft }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="location" size={20} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Txt v="small" muted>
                  {address.who}
                  {address.label ? ` · ${address.label}` : ''}
                </Txt>
                {address.lines.filter(Boolean).map((l, i) => (
                  <Txt key={i} v={i === 0 ? 'bodyStrong' : 'body'}>
                    {l}
                  </Txt>
                ))}
              </View>
            </Row>
          ) : null}
          {note ? (
            <Txt v="small" muted>
              {note}
            </Txt>
          ) : null}
          {children}
          <Button title={confirmLabel} icon="checkmark-circle" onPress={onConfirm} disabled={confirmDisabled} />
          <Button variant="secondary" title="No, change address" icon="create-outline" onPress={onChange} />
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
