export type Group = "resin" | "feedstock" | "oil";

export interface Product {
  /** Mã hiển thị */
  code: string;
  /** Mã trên Sina (nf_ = hợp đồng TQ, hf_ = hợp đồng quốc tế) */
  sina: string;
  name: string;
  desc: string;
  exchange: string;
  group: Group;
  currency: "CNY" | "USD";
  /** Đơn vị giá gốc */
  unit: string;
  /** Số kg trong một đơn vị giá gốc, dùng để đổi sang VND/kg. null = không đổi theo kg */
  kgPerUnit: number | null;
}

export const PRODUCTS: Product[] = [
  // Nhựa nguyên sinh
  { code: "PP", sina: "nf_PP0", name: "Nhựa PP", desc: "Polypropylene", exchange: "DCE", group: "resin", currency: "CNY", unit: "CNY/tấn", kgPerUnit: 1000 },
  { code: "LLDPE", sina: "nf_L0", name: "Nhựa PE (LLDPE)", desc: "Polyethylene mạch thẳng tỷ trọng thấp", exchange: "DCE", group: "resin", currency: "CNY", unit: "CNY/tấn", kgPerUnit: 1000 },
  { code: "PVC", sina: "nf_V0", name: "Nhựa PVC", desc: "Polyvinyl chloride", exchange: "DCE", group: "resin", currency: "CNY", unit: "CNY/tấn", kgPerUnit: 1000 },
  { code: "PET", sina: "nf_PR0", name: "Hạt PET chai", desc: "PET bottle chip", exchange: "ZCE", group: "resin", currency: "CNY", unit: "CNY/tấn", kgPerUnit: 1000 },
  // Nguyên liệu đầu vào của nhựa
  { code: "SM", sina: "nf_EB0", name: "Styrene (SM)", desc: "Nguyên liệu PS, ABS, EPS", exchange: "DCE", group: "feedstock", currency: "CNY", unit: "CNY/tấn", kgPerUnit: 1000 },
  { code: "PL", sina: "nf_PL0", name: "Propylene", desc: "Nguyên liệu PP", exchange: "ZCE", group: "feedstock", currency: "CNY", unit: "CNY/tấn", kgPerUnit: 1000 },
  { code: "MEG", sina: "nf_EG0", name: "Ethylene glycol (MEG)", desc: "Nguyên liệu PET", exchange: "DCE", group: "feedstock", currency: "CNY", unit: "CNY/tấn", kgPerUnit: 1000 },
  { code: "PTA", sina: "nf_TA0", name: "PTA", desc: "Nguyên liệu PET", exchange: "ZCE", group: "feedstock", currency: "CNY", unit: "CNY/tấn", kgPerUnit: 1000 },
  { code: "PX", sina: "nf_PX0", name: "Paraxylene (PX)", desc: "Nguyên liệu PTA", exchange: "ZCE", group: "feedstock", currency: "CNY", unit: "CNY/tấn", kgPerUnit: 1000 },
  { code: "BZ", sina: "nf_BZ0", name: "Benzen", desc: "Nguyên liệu styrene", exchange: "DCE", group: "feedstock", currency: "CNY", unit: "CNY/tấn", kgPerUnit: 1000 },
  // Dầu thô tham chiếu
  { code: "BRENT", sina: "hf_OIL", name: "Dầu Brent", desc: "Giá dầu thô tham chiếu", exchange: "ICE", group: "oil", currency: "USD", unit: "USD/thùng", kgPerUnit: null },
  { code: "WTI", sina: "hf_CL", name: "Dầu WTI", desc: "Giá dầu thô tham chiếu", exchange: "NYMEX", group: "oil", currency: "USD", unit: "USD/thùng", kgPerUnit: null },
];

export const GROUP_LABEL: Record<Group, string> = {
  resin: "Nhựa nguyên sinh",
  feedstock: "Nguyên liệu sản xuất nhựa",
  oil: "Dầu thô tham chiếu",
};

export const CN_PRODUCTS = PRODUCTS.filter((p) => p.sina.startsWith("nf_"));

export function findProduct(code: string) {
  return PRODUCTS.find((p) => p.code.toLowerCase() === code.toLowerCase());
}
