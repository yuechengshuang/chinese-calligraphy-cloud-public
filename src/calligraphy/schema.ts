import { z } from 'zod';
const httpsUrl = z.string().regex(/^https:\/\//i).pipe(z.url());

export const styles = ['篆书', '隶书', '楷书', '行书', '草书'] as const;
export const dynasties = [
  '先秦',
  '秦',
  '汉',
  '晋',
  '南北朝',
  '隋',
  '唐',
  '五代',
  '宋',
  '元',
  '明',
  '清',
  '近现代',
] as const;
export const attributionSchema = z.enum([
  'certain',
  'traditional',
  'attributed',
  'unknown',
  'disputed',
]);
export const rightsSchema = z.object({
  source: z.string(),
  sourceURL: z.url().nullable(),
  institution: z.string().nullable(),
  license: z.enum([
    'Public Domain',
    'CC0',
    'CC BY 4.0',
    'CC BY-SA 4.0',
    'unknown',
  ]),
  rightsStatement: z.string(),
  attribution: z.string(),
  downloadDate: z.iso.date().nullable(),
  accessedAt: z.iso.date().optional(),
});
const sourcePdfSchema = z.object({
  url: httpsUrl,
  page: z.number().int().positive(),
  attribution: z.string().trim().min(1),
  licenseLabel: z.string().trim().min(1),
  licenseUrl: httpsUrl,
});
export type SourcePdf = z.infer<typeof sourcePdfSchema>;

export const sourceSchema = z.object({
  title: z.string(),
  url: z.url(),
  accessedAt: z.iso.date(),
  supports: z.array(z.string()),
  imageLinkLabel: z.string().trim().min(1).optional(),
  pdf: sourcePdfSchema.optional(),
}).refine(source => !source.imageLinkLabel || httpsUrl.safeParse(source.url).success, {
  message: '外部观图来源须使用 HTTPS',
  path: ['url'],
});
export const imageSourceSchema = z
  .object({
    id: z.string(),
    type: z.enum(['local', 'remote', 'iiif']),
    url: z.string().nullable(),
    thumbnail: z.string().nullable(),
    width: z.number().positive().nullable(),
    height: z.number().positive().nullable(),
    iiifManifest: z.url().nullable(),
    alt: z.string().min(1),
    rights: rightsSchema,
  })
  .superRefine((image, ctx) => {
    const { url, thumbnail, type, rights } = image;
    if (!url && !thumbnail) return;

    const date = type === 'remote' ? (rights.accessedAt ?? rights.downloadDate) : rights.downloadDate;
    if (!rights.sourceURL || !date || !rights.attribution.trim()) {
      ctx.addIssue({
        code: 'custom',
        message: type === 'remote' ? '在线图像须记录来源、署名和查阅日期' : '图片必须记录来源、署名和下载日期',
        path: ['rights'],
      });
    }
    if (type === 'remote') {
      for (const field of ['url', 'thumbnail'] as const) {
        if (image[field] && !httpsUrl.safeParse(image[field]).success) {
          ctx.addIssue({ code: 'custom', message: '在线图像须使用 HTTPS', path: [field] });
        }
      }
    }
    if (rights.license === 'unknown')
      ctx.addIssue({
        code: 'custom',
        message: '未明确许可的图片不得发布',
        path: ['rights', 'license'],
      });
  });
export const forms = [
  'handscroll',
  'hanging_scroll',
  'album',
  'stele',
  'rubbing',
  'couplet',
  'screen',
  'misc',
] as const;
export const witnessSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(['original', 'copy', 'rubbing', 'engraving', 'unknown']),
  dateDisplay: z.string(),
  artist: z.string().trim().min(1).optional(),
  artistAttribution: attributionSchema,
  institution: z.string().nullable(),
  accessionNumber: z.string().nullable(),
  form: z.enum(forms).optional(),
  // A photographed view may show a scroll segment, a spread or its mounting, rather than one leaf.
  imageSequence: z.enum(['pages', 'views']).optional(),
  // Initial artwork view; preserve the source sequence, including covers and mounting.
  preferredImageId: z.string().optional(),
  material: z.string().nullable().optional(),
  dimensions: z.string().nullable().optional(),
  notes: z.string(),
  imageSources: z.array(imageSourceSchema),
  sources: z.array(sourceSchema),
  rights: rightsSchema,
}).superRefine((witness, ctx) => {
  if (new Set(witness.imageSources.map(image=>image.id)).size!==witness.imageSources.length)
    ctx.addIssue({code:'custom',message:'同一版本内的图像 ID 必须唯一',path:['imageSources']});
  if (witness.preferredImageId && !witness.imageSources.some(image => image.id === witness.preferredImageId))
    ctx.addIssue({code:'custom',message:'首幅展示图必须属于当前版本',path:['preferredImageId']});
});
export const workSchema = z
  .object({
    id: z.string().min(1),
    slug: z.string().min(1),
    title: z.string().min(1),
    alternateTitles: z.array(z.string()),
    artist: z.string(),
    artistAttribution: attributionSchema,
    dynasty: z.enum(dynasties),
    period: z.string().nullable(),
    dateDisplay: z.string(),
    dateStart: z.number().int().nullable(),
    dateEnd: z.number().int().nullable(),
    dateCertainty: z.enum([
      'exact',
      'circa',
      'range',
      'dynasty_only',
      'disputed',
    ]),
    primaryStyle: z.enum(styles),
    secondaryStyles: z.array(z.enum(styles)),
    styleTags: z.array(z.string()),
    form: z.enum(forms),
    material: z.string().nullable(),
    dimensions: z.string().nullable(),
    workIdentity: z.object({
      originalStatus: z.enum(['extant', 'lost', 'unknown']),
      note: z.string(),
    }),
    currentHoldingInstitution: z.string().nullable(),
    accessionNumber: z.string().nullable(),
    description: z.string(),
    story: z.string().nullable(),
    transcription: z.string().nullable(),
    notes: z.array(z.string()),
    sources: z.array(sourceSchema),
    imageSources: z.array(imageSourceSchema),
    rights: rightsSchema,
    featured: z.boolean(),
    importance: z.number().min(1).max(3),
    tags: z.array(z.string()),
    witnesses: z.array(witnessSchema),
    verification: z.enum(['draft', 'partial', 'verified']),
  })
  .superRefine((w, ctx) => {
    if (new Set(w.imageSources.map(image=>image.id)).size!==w.imageSources.length)
      ctx.addIssue({code:'custom',message:'作品层图像 ID 必须唯一',path:['imageSources']});
    if (w.verification !== 'draft' && !w.sources.length)
      ctx.addIssue({ code: 'custom', message: '已核实状态必须附事实来源' });
    if (w.dateStart !== null && w.dateEnd !== null && w.dateStart > w.dateEnd)
      ctx.addIssue({ code: 'custom', message: '年代范围顺序错误' });
    if (new Set(w.witnesses.map((v) => v.id)).size !== w.witnesses.length)
      ctx.addIssue({ code: 'custom', message: '版本 ID 重复' });
  });
export const catalogSchema = z.array(workSchema).superRefine((works, ctx) => {
  for (const key of ['id', 'slug'] as const)
    if (new Set(works.map((w) => w[key])).size !== works.length)
      ctx.addIssue({ code: 'custom', message: `作品 ${key} 必须唯一` });
});
export type Work = z.infer<typeof workSchema>;
export type Witness = z.infer<typeof witnessSchema>;
export type ImageSource = z.infer<typeof imageSourceSchema>;
export type BrowseMode = 'dynasty' | 'artist' | 'style';
export type Point3 = [number, number, number];
