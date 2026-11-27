export type Sample = {
  id: string;
  title: string;
  caption: string;
  sellerFacts: string;
  complaints?: string[];
};

// Sample customer messages written for the demo (not real customers).
const DRESS_COMPLAINTS = [
  "Didi dress bahut tight hai, M liya tha",
  "size chhota aaya, chest pe fit nahi ho raha",
  "photo me blue tha, ye toh greyish green hai",
  "rang photo jaisa nahi hai",
  "Kapda cotton nahi lagta, thoda synthetic feel hai",
  "Bahut tight hai shoulders pe",
  "L lena chahiye tha shayad, M bahut chhota hai",
  "colour bilkul alag hai yaar",
  "parcel 6 din late aaya",
  "Nice dress, collar bahut accha hai",
  "true to size likha tha par chhota hai",
  "courier wala rude tha",
  "fabric garmi me chipakta hai",
  "shade dull hai, photo me bright tha",
  "Loved the high-low hem!",
];

export const SAMPLES: Sample[] = [
  {
    id: "FD85azMooDE",
    title: "Shirt dress",
    caption: "Pure cotton shirt dress with a band collar and a high-low hem. True to size, perfect for summer.",
    sellerFacts: "",
    complaints: DRESS_COMPLAINTS,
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
