export type ProductPlan = 'free' | 'pro';

export interface ProductLicense {
  key: string;
  instanceId: string;
  status: 'active' | 'invalid' | 'offline';
  validatedAt: number;
  productId?: number;
  activationUsage?: number;
  activationLimit?: number | null;
}

export type UsageKey =
  | 'previews'
  | 'generations'
  | 'pageScans'
  | 'primitiveMigrations'
  | 'semanticMigrations';

export interface ProductState {
  plan: ProductPlan;
  license?: ProductLicense;
  usage: Record<UsageKey, number>;
}

export const DEFAULT_PRODUCT_STATE: ProductState = {
  plan: 'free',
  usage: {
    previews: 0,
    generations: 0,
    pageScans: 0,
    primitiveMigrations: 0,
    semanticMigrations: 0,
  },
};

export const PRODUCT_FEATURES = {
  visualStyle: { minimumPlan: 'pro' as const },
  lightColorSystem: { minimumPlan: 'free' as const },
  darkMode: { minimumPlan: 'pro' as const },
  typography: { minimumPlan: 'free' as const },
  effects: { minimumPlan: 'free' as const },
  componentTokens: { minimumPlan: 'pro' as const },
  componentLibrary: { minimumPlan: 'pro' as const },
  accessibilityQa: { minimumPlan: 'pro' as const },
};

const PLAN_RANK: Record<ProductPlan, number> = { free: 0, pro: 1 };

export function canUseFeature(
  plan: ProductPlan,
  feature: keyof typeof PRODUCT_FEATURES,
): boolean {
  return PLAN_RANK[plan] >= PLAN_RANK[PRODUCT_FEATURES[feature].minimumPlan];
}

export function normalizeProductState(value: unknown): ProductState {
  if (!value || typeof value !== 'object') {
    return {
      plan: DEFAULT_PRODUCT_STATE.plan,
      usage: { ...DEFAULT_PRODUCT_STATE.usage },
    };
  }
  const candidate = value as Partial<ProductState>;
  const license = candidate.license;
  const verifiedLicense = license?.status === 'active'
    && typeof license.key === 'string' && license.key.length >= 12
    && typeof license.instanceId === 'string' && license.instanceId.length >= 12;
  const plan: ProductPlan = verifiedLicense ? 'pro' : 'free';
  const usage = candidate.usage ?? DEFAULT_PRODUCT_STATE.usage;
  return {
    plan,
    license,
    usage: {
      previews: Number(usage.previews) || 0,
      generations: Number(usage.generations) || 0,
      pageScans: Number(usage.pageScans) || 0,
      primitiveMigrations: Number(usage.primitiveMigrations) || 0,
      semanticMigrations: Number(usage.semanticMigrations) || 0,
    },
  };
}
