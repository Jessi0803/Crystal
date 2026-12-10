import { z } from "zod";
import { PRODUCT_COLOR_SCHEMES } from "../shared/productColors";

// 主要色系為選填；空字串表示不設定或清除。
export const productColorInput = z.enum(PRODUCT_COLOR_SCHEMES).or(z.literal(""));

// 明確送 null 或空字串表示清除；省略欄位則保留原設定。
export const secondaryProductColorInput = z.union([
  z.enum(PRODUCT_COLOR_SCHEMES),
  z.literal("").transform(() => null),
  z.null(),
]).optional();
