export interface MediaAssetInfo {
  src: string
  alt: string
  credit: string
}

const MATERIAL_MEDIA_MAP: Array<{ match: RegExp; asset: MediaAssetInfo }> = [
  {
    match: /(rice|husk|chaff|hull|paddy|ag_rice)/i,
    asset: {
      src: '/images/mat-rice-husk.jpg',
      alt: 'Cleaned golden agricultural rice husks prepared for industrial valorisation',
      credit: 'Wikimedia Commons · CC BY-SA 3.0',
    },
  },
  {
    match: /(coconut|coir|pith|copra|ag_coco)/i,
    asset: {
      src: '/images/mat-coconut-coir.jpg',
      alt: 'Coconut husk and coir processing yard with fibrous agricultural feedstock',
      credit: 'Rprasanth1 · CC BY-SA 4.0',
    },
  },
  {
    match: /(pineapple|fruit|peel|pomace|food|ag_pine|ag_fruit)/i,
    asset: {
      src: '/images/mat-pineapple-peel.jpg',
      alt: 'Commercial pineapple agricultural harvesting and processing logistics',
      credit: 'Gonzales & Juntilla · CC BY-SA 3.0',
    },
  },
  {
    match: /(sawdust|wood|timber|shaving|bark|forestry|ind_wood)/i,
    asset: {
      src: '/images/mat-sawdust.jpg',
      alt: 'Industrial timber mill conveyor discharging dry wood sawdust feed',
      credit: 'fir0002 / flagstaffotos · GFDL 1.2',
    },
  },
  {
    match: /(pellet|briquette|biomass|ash|fuel)/i,
    asset: {
      src: '/images/mat-biomass-pellets.jpg',
      alt: 'Densified lignocellulosic biomass pellets from recovered wood fibre',
      credit: 'Americanheritagebiomass · CC BY-SA 4.0',
    },
  },
]

const DEFAULT_MEDIA: MediaAssetInfo = {
  src: '/images/hero-agriculture.jpg',
  alt: 'Green agricultural plantation hills supporting regional circular feedstock supply',
  credit: 'Bernard Gagnon · CC BY-SA 3.0',
}

export function resolveMaterialMedia(title: string, categoryCode?: string): MediaAssetInfo {
  const combined = `${title} ${categoryCode ?? ''}`
  const hit = MATERIAL_MEDIA_MAP.find((entry) => entry.match.test(combined))
  return hit ? hit.asset : DEFAULT_MEDIA
}
