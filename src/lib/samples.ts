export type Sample = {
  id: string;
  title: string;
  caption: string;
  sellerFacts: string;
};

export const SAMPLES: Sample[] = [
  {
    id: "FD85azMooDE",
    title: "Shirt dress",
    caption: "Pure cotton shirt dress with a band collar and a high-low hem. True to size, perfect for summer.",
    sellerFacts: "",
  },
  {
    id: "dYMt4ug7Vxs",
    title: "Paisley kurti",
    caption: "Navy paisley kurti with a contrast border at the hem. Full length, soft rayon.",
    sellerFacts: "Fabric: rayon",
  },
  {
    id: "e_Ha_TxDlG0",
    title: "Tiered kurti",
    caption: "Yellow tiered kurti with an embroidered yoke and short sleeves.",
    sellerFacts: "",
  },
  {
    id: "O0cIyQ-h4rE",
    title: "Batik cushion cover",
    caption: "Hand-dyed batik cushion cover with violet diamonds. 16 x 16 inch, 100% cotton.",
    sellerFacts: "Size: 16 x 16 inch",
  },
];

export const sampleImage = (id: string, kind: "real" | "ai") => `/samples/${id}-${kind}.jpg`;
