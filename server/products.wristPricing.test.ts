import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "./db";
import { productRouter } from "./routers/products";

vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./productPublishing", () => ({
  applyDueProductSchedules: vi.fn(),
  trySyncChatbotKnowledge: vi.fn(),
}));

const product = {
  name: "手圍區間測試商品",
  category: "healing",
  categoryLabel: "療癒系列",
  price: 1580,
  image: "/images/d-design/d005.jpg",
  wristSizeMin: 13,
  wristSizeMax: 19,
};

const insert = vi.fn();
const update = vi.fn(() => ({ where: vi.fn() }));

function caller() {
  return productRouter.createCaller({
    user: { id: 1, role: "admin" },
    req: { headers: {} },
    res: {},
  } as Parameters<typeof productRouter.createCaller>[0]);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getDb).mockResolvedValue({
    insert: () => ({ values: insert }),
    update: () => ({ set: update }),
  } as unknown as Awaited<ReturnType<typeof getDb>>);
});

describe("商品手圍區間售價", () => {
  const rule = (maxWristSize: number, price = 1580) => ({ maxWristSize, price });

  it.each([
    ["結束值低於商品最小手圍", [rule(12.5), rule(19)]],
    ["結束值超出商品最大手圍", [rule(19.5)]],
    ["最後一段未涵蓋商品最大手圍", [rule(18.5)]],
    ["結束值重複", [rule(17), rule(17), rule(19)]],
    ["結束值未遞增", [rule(17), rule(16.5), rule(19)]],
    ["結束值不符合 0.5 cm 間距", [rule(14.2), rule(19)]],
    ["售價為負數", [rule(19, -1)]],
    ["售價為小數", [rule(19, 1.5)]],
    ["售價為無效數字", [rule(19, NaN)]],
  ] as const)("新增和更新均拒絕%s", async (_reason, rules) => {
    const input = { ...product, wristSizePriceRules: [...rules] };
    await expect(caller().create(input)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller().update({ ...input, id: "wrist-price-test" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(getDb).not.toHaveBeenCalled();
  });

  it("維持既有欄位格式與各段售價", async () => {
    const rules = [rule(13.5, 1480), rule(17), rule(19, 1680)];
    await caller().create({ ...product, wristSizePriceRules: rules });
    await caller().update({ ...product, id: "wrist-price-test", wristSizePriceRules: rules });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ wristSizePriceRules: rules }));
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ wristSizePriceRules: rules }));
  });

  it("接受沿用商品售價與單一手圍的有效設定", async () => {
    await caller().create(product);
    expect(insert).toHaveBeenLastCalledWith(expect.objectContaining({ wristSizePriceRules: [] }));
    const rules = [rule(13, 0)];
    await caller().create({ ...product, wristSizeMax: 13, wristSizePriceRules: rules });
    expect(insert).toHaveBeenLastCalledWith(expect.objectContaining({ wristSizePriceRules: rules }));
  });
});
