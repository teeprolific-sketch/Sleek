/**
 * Banks and licensed money accounts in Nigeria that can receive payouts.
 * Commercial, merchant and non-interest banks, payment service banks and the
 * microfinance / digital banks people use every day. Shown in the payout
 * account dropdown. [Sleek to confirm the final list with its payment partner,
 * since the partner decides which bank codes it can pay into.]
 */
export const NIGERIAN_BANKS: { name: string; kind: 'Commercial' | 'Merchant' | 'Non-interest' | 'Payment service bank' | 'Microfinance & digital' }[] = [
  // Commercial banks
  ...[
    'Access Bank',
    'Citibank Nigeria',
    'Ecobank Nigeria',
    'Fidelity Bank',
    'First Bank of Nigeria',
    'First City Monument Bank (FCMB)',
    'Globus Bank',
    'Guaranty Trust Bank (GTBank)',
    'Keystone Bank',
    'Optimus Bank',
    'Parallex Bank',
    'Polaris Bank',
    'PremiumTrust Bank',
    'Providus Bank',
    'Signature Bank',
    'Stanbic IBTC Bank',
    'Standard Chartered Bank',
    'Sterling Bank',
    'SunTrust Bank',
    'Titan Trust Bank',
    'Union Bank of Nigeria',
    'United Bank for Africa (UBA)',
    'Unity Bank',
    'Wema Bank (ALAT)',
    'Zenith Bank',
  ].map((name) => ({ name, kind: 'Commercial' as const })),
  // Non-interest banks
  ...['Jaiz Bank', 'Lotus Bank', 'TAJBank', 'The Alternative Bank'].map((name) => ({ name, kind: 'Non-interest' as const })),
  // Merchant banks
  ...['Coronation Merchant Bank', 'FBNQuest Merchant Bank', 'FSDH Merchant Bank', 'Greenwich Merchant Bank', 'Nova Merchant Bank', 'Rand Merchant Bank'].map((name) => ({ name, kind: 'Merchant' as const })),
  // Payment service banks
  ...['9PSB', 'Hope PSB', 'MoMo PSB', 'SmartCash PSB'].map((name) => ({ name, kind: 'Payment service bank' as const })),
  // Microfinance and digital banks
  ...[
    'AB Microfinance Bank',
    'Accion Microfinance Bank',
    'Baobab Microfinance Bank',
    'Carbon',
    'FairMoney Microfinance Bank',
    'Fina Trust Microfinance Bank',
    'GoMoney',
    'Kuda Microfinance Bank',
    'LAPO Microfinance Bank',
    'Mint Microfinance Bank',
    'Moniepoint Microfinance Bank',
    'OPay',
    'Paga',
    'PalmPay',
    'Raven Bank',
    'Renmoney Microfinance Bank',
    'Rubies Microfinance Bank',
    'Sparkle Microfinance Bank',
    'VFD Microfinance Bank',
  ].map((name) => ({ name, kind: 'Microfinance & digital' as const })),
];

export const BANK_NAMES = NIGERIAN_BANKS.map((b) => b.name);
