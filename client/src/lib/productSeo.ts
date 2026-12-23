import { SITE_ORIGIN } from "@shared/journal";
import { BRAND_NAME, SITE_NAME } from "@shared/branding";
import { isSafeImageSrc, richTextToPlainText } from "@shared/richText";
import type { Product } from "./data";
import { normalizeImageUrl } from "./purchaseOptions";
import {
  buildWristSizes,
  DEFAULT_CLASP_OPTIONS,
  DEFAULT_WRIST_SIZE,
  getProductDetailPricing,
  hasProductWristSize,
  PAID_CLASP_SURCHARGE,
} from "./pricing";

type SeoProduct = Pick<
  Product,
  "id" | "name" | "category" | "price" | "image"
> & {
  subtitle?: string | null;
  description?: string | null;
  crystalType?: string | null;
  images?: string[] | null;
  originalPrice?: number | null;
  howToUse?: string[] | null;
  wristSizePriceRules?: Product["wristSizePriceRules"] | null;
  purchaseOptions?: Product["purchaseOptions"] | null;
  claspOptions?: Product["claspOptions"] | null;
  showWristSize?: boolean;
  wristSizeMin?: number;
  wristSizeMax?: number;
};

type Availability = { available: boolean; isPreorder: boolean; heldOptionQuantities?: Record<string, number> };
export type ProductSeo = {
  title: string;
  description: string;
  path: string;
  name: string;
  noindex: boolean;
  image?: string;
  jsonLd: Record<string, unknown>[];
  price?: number;
  specifications?: { materials: string[]; wristSize?: string };
};

export function productPath(id: string) {
  return `/products/${encodeURIComponent(id)}`;
}

export function productSeo(
  product: SeoProduct,
  availability?: Availability
): ProductSeo {
  const name = product.name.trim();
  const details = [product.description, product.crystalType, product.subtitle]
    .map(value => richTextToPlainText(value ?? "").replace(/\s+/g, " "))
    .find(Boolean);
  const description = details ? `${name}｜${details}` : name;
  const path = productPath(product.id);
  const url = SITE_ORIGIN + path;
  const images = (product.images?.length ? product.images : [product.image])
    .map(normalizeImageUrl)
    .filter(image => isSafeImageSrc(image) && URL.canParse(image, SITE_ORIGIN))
    .map(image => new URL(image, SITE_ORIGIN).href);
  const image = images[0];
  const noindex = product.category === "test";
  if (noindex || product.category === "custom") {
    return {
      title: `${name}｜${SITE_NAME}`,
      description,
      path,
      image,
      name,
      noindex,
      jsonLd: [],
    };
  }

  const option = product.purchaseOptions?.find(item => item.active !== false);
  const sizes = buildWristSizes(product.wristSizeMin, product.wristSizeMax);
  const materials = Array.from(new Set(
    richTextToPlainText(product.crystalType ?? "")
      .split(/(?:^|[｜|\r\n])\s*功效[：:]/)[0]
      .split(/[、，,｜|\r\n]+/)
      .map(item => item.trim().replace(/^(?:水晶(?:材質)?|材質)[：:]\s*/, ""))
      .filter(Boolean)
  ));
  const titleMaterials = materials
    .filter(material => material.length <= 12 && !/[：:。；;]/.test(material) && !name.includes(material))
    .slice(0, 2);
  const wristSize = hasProductWristSize(product)
    ? `${sizes.length > 1 ? `${sizes[0]}–${sizes.at(-1)}` : sizes[0]} cm`
    : undefined;
  const size = Number(
    sizes.includes(DEFAULT_WRIST_SIZE) ? DEFAULT_WRIST_SIZE : sizes[0]
  );
  const groupSizes = (option?.wristSizeGroups ?? []).map(() => size);
  const { basePrice } = getProductDetailPricing(product, option, size, groupSizes);
  const clasps = product.claspOptions ?? DEFAULT_CLASP_OPTIONS;
  const paidClasp =
    !clasps.includes("elastic") &&
    (clasps.includes("lobster") || clasps.includes("magnetic"));
  const price = basePrice + (paidClasp ? PAID_CLASP_SURCHARGE : 0);
  const held = option ? new Map(Object.entries(availability?.heldOptionQuantities ?? {})).get(option.id) ?? 0 : 0;
  const soldOut = option?.stock != null ? option.stock !== -1 && option.stock <= held : availability?.available === false;
  const stock =
    soldOut
      ? "OutOfStock"
      : availability?.isPreorder
        ? "PreOrder"
        : "InStock";

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name,
      description,
      url,
      sku: product.id,
      brand: { "@type": "Brand", name: BRAND_NAME },
      ...(images.length ? { image: images } : {}),
      ...(availability && price > 0
        ? {
            offers: {
              "@type": "Offer",
              url,
              price,
              priceCurrency: "TWD",
              availability: `https://schema.org/${stock}`,
            },
          }
        : {}),
    },
  ];

  return {
    title: [name, titleMaterials.join("・"), SITE_NAME].filter(Boolean).join("｜"),
    description,
    path,
    image,
    name,
    noindex,
    jsonLd,
    price,
    specifications: { materials, wristSize },
  };
}
