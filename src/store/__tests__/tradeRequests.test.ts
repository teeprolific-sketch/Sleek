jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import { category, CATEGORIES } from '../../data/categories';
import { tradeInfo } from '../../data/tradeInfo';
import { bestTrade } from '../../domain/tradeSearch';
import { setAdminActor, useStore } from '..';

describe('“Other” trades: the artisan proposes, Sleek edits and approves, the trade goes live', () => {
  it('works end to end', async () => {
    const s = useStore.getState();
    const art = s.artisans.find((a) => a.identity.faceMatch === 'passed' && !a.workers.length)!;
    useStore.setState({ session: { ...s.session, role: 'artisan', userId: art.id } });
    const before = CATEGORIES.length;
    const uris = ['file:///a1.jpg', 'file:///a2.jpg', 'file:///a3.jpg'];
    expect((await s.proposeTrade({ name: 'Plumber', description: 'I fix pipes and taps in homes.', group: 'Home Repairs', uris })).ok).toBe(false);
    const r = await useStore.getState().proposeTrade({ name: 'Kitchen Hood Installer', description: 'Installs and cleans kitchen hoods and chimney extractors.', group: 'Home Repairs', uris });
    expect(r.ok).toBe(true);
    const id = r.ok ? r.value : '';
    expect(useStore.getState().tradeRequests[0].status).toBe('in_review');
    expect(CATEGORIES.length).toBe(before);
    expect(useStore.getState().reviewTradeRequest({ requestId: id, decision: 'approved', name: 'Kitchen Hood Installer', description: 'x', group: 'Home Repairs', risk: 'standard', note: '' }).ok).toBe(false);
    setAdminActor({ id: 'adm_test', name: 'Test Reviewer' } as never);
    const ok = useStore.getState().reviewTradeRequest({ requestId: id, decision: 'approved', name: 'Kitchen Hood & Extractor Installer', description: 'Installs, fixes and cleans kitchen hoods and extractors.', group: 'Home Repairs', risk: 'standard', keywords: ['hood', 'extractor', 'chimney'], note: '' });
    expect(ok.ok).toBe(true);
    const catId = ok.ok ? ok.value! : '';
    expect(CATEGORIES.length).toBe(before + 1);
    expect(category(catId).name).toBe('Kitchen Hood & Extractor Installer');
    expect(tradeInfo(catId)?.description).toMatch(/kitchen hoods/);
    expect(bestTrade('someone to install a chimney extractor')).toBe(catId);
    const after = useStore.getState().artisans.find((a) => a.id === art.id)!;
    expect(after.skills.find((k) => k.categoryId === catId)?.status).toBe('approved');
    expect(useStore.getState().customTrades).toHaveLength(1);
    expect(useStore.getState().tradeRequests[0].status).toBe('approved');
    setAdminActor(null as never);
  });
});
