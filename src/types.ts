export type Brand = 'acha' | 'construalv';
export type Property = {
  id: string; title: string; subtitle: string; description: string; type: 'casa' | 'apartamento';
  city: string; state: string; neighborhood: string; address: string; bedrooms: number; suites: number;
  parking: number | null; area: number; totalArea: number | null; features: string[];
  images: string[]; video: string; videoPoster?: string; brands: Brand[]; priceCents: number | null;
  priceVisibility: 'show' | 'on_request'; status: 'published' | 'draft' | 'archived'; version: number; updatedAt: string;
};
export type BrandSettings = { brand: Brand; whatsapp: string; musicEnabled: boolean; musicProvider: 'spotify' | 'youtube'; playlistUrl: string; playlistId: string; musicTitle: string };
export type Lead = { routing?: { owner: string | null; reason: string; alert: string | null }; id: string; brand: Brand; property_id: string | null; payload: string; status: string; attempts: number; error: string | null; created_at: string };
export type Session = { authenticated: boolean; authorized: boolean; canClaim: boolean; name: string; email: string };
