import { activeCity } from "./city";
import { straightKm } from "./geo";
import type { Place } from "./types";

/**
 * SAMPLE DATA. These print shops and food spots are fictional placeholders.
 * Replace with a real places source (your own directory or a places API) before launch.
 */
export const PLACES: Place[] = [
  // Hitech City
  { id: "p1", kind: "print", name: "Cyber Print Point", area: "Hitech City", lat: 17.4489, lng: 78.3791, hours: "8:00 AM – 9:30 PM", price: 2, detail: "B&W ₹2/page · Colour ₹10 · Passport photos" },
  { id: "p2", kind: "print", name: "PrintKart Express", area: "Hitech City", lat: 17.4441, lng: 78.3779, hours: "9:00 AM – 9:00 PM", price: 2, detail: "B&W ₹2/page · Prints from WhatsApp or email" },
  { id: "f1", kind: "food", name: "Annapurna Tiffins", area: "Hitech City", lat: 17.4497, lng: 78.3829, hours: "6:30 AM – 3:30 PM", price: 50, detail: "Idli, dosa, pongal · Plate from ₹40" },
  { id: "f2", kind: "food", name: "Student Meals Mess", area: "Hitech City", lat: 17.4432, lng: 78.3798, hours: "12:00 PM – 3:30 PM", price: 70, detail: "Unlimited veg meals ₹70" },
  // Madhapur
  { id: "p3", kind: "print", name: "Sri Balaji Prints", area: "Madhapur", lat: 17.4471, lng: 78.3902, hours: "8:30 AM – 10:00 PM", price: 2, detail: "B&W ₹2/page · Lamination · Spiral binding" },
  { id: "p4", kind: "print", name: "Metro Print Hub", area: "Madhapur", lat: 17.4383, lng: 78.3861, hours: "8:00 AM – 9:00 PM", price: 2, detail: "B&W ₹2/page · Colour ₹8 · Photos in 5 min" },
  { id: "f3", kind: "food", name: "Ayyappa Tiffin Centre", area: "Madhapur", lat: 17.4492, lng: 78.3928, hours: "6:00 AM – 11:30 AM", price: 45, detail: "Idli, vada, upma · Plate from ₹35" },
  { id: "f4", kind: "food", name: "Ruchi Meals", area: "Madhapur", lat: 17.4369, lng: 78.3832, hours: "12:00 PM – 4:00 PM", price: 75, detail: "Veg thali ₹75 · Curd rice ₹50" },
  // Ameerpet
  { id: "p5", kind: "print", name: "Maitri Copy & Prints", area: "Ameerpet", lat: 17.4382, lng: 78.4471, hours: "7:30 AM – 10:30 PM", price: 1.5, detail: "B&W ₹1.50/page · Resume printing on bond paper" },
  { id: "p6", kind: "print", name: "Quick Copy Centre", area: "Ameerpet", lat: 17.4396, lng: 78.4459, hours: "8:00 AM – 10:00 PM", price: 2, detail: "B&W ₹2/page · Passport photos ₹60 for 8" },
  { id: "f5", kind: "food", name: "Sri Sai Tiffins", area: "Ameerpet", lat: 17.4369, lng: 78.4491, hours: "6:00 AM – 12:00 PM", price: 40, detail: "Dosa, puri, bonda · Plate from ₹30" },
  { id: "f6", kind: "food", name: "Hostel Boys Mess", area: "Ameerpet", lat: 17.4404, lng: 78.4446, hours: "12:30 PM – 3:30 PM", price: 60, detail: "Unlimited veg meals ₹60" },
  // Gachibowli
  { id: "p7", kind: "print", name: "Campus Print Zone", area: "Gachibowli", lat: 17.4412, lng: 78.3511, hours: "8:30 AM – 9:00 PM", price: 2, detail: "B&W ₹2/page · Colour ₹10" },
  { id: "p8", kind: "print", name: "Stadium Road Prints", area: "Gachibowli", lat: 17.4474, lng: 78.3502, hours: "9:00 AM – 9:30 PM", price: 2, detail: "B&W ₹2/page · Scan and email" },
  { id: "f7", kind: "food", name: "Telangana Tiffin House", area: "Gachibowli", lat: 17.4395, lng: 78.3471, hours: "6:30 AM – 3:00 PM", price: 55, detail: "Tiffins from ₹40 · Lemon rice ₹55" },
  { id: "f8", kind: "food", name: "Budget Bowl Meals", area: "Gachibowli", lat: 17.4469, lng: 78.3478, hours: "12:00 PM – 4:00 PM", price: 79, detail: "Rice bowl with curry ₹79" },
  // Begumpet
  { id: "p9", kind: "print", name: "Station Road Prints", area: "Begumpet", lat: 17.4439, lng: 78.4651, hours: "8:00 AM – 9:30 PM", price: 2, detail: "B&W ₹2/page · Lamination" },
  { id: "p10", kind: "print", name: "Greenlands Digital Prints", area: "Begumpet", lat: 17.4366, lng: 78.4594, hours: "9:00 AM – 8:30 PM", price: 2, detail: "B&W ₹2/page · Colour ₹10 · Photos" },
  { id: "f9", kind: "food", name: "Patel Road Tiffins", area: "Begumpet", lat: 17.4452, lng: 78.4679, hours: "6:30 AM – 11:30 AM", price: 45, detail: "Idli, dosa, mysore bonda · Plate from ₹35" },
  { id: "f10", kind: "food", name: "Amma Meals", area: "Begumpet", lat: 17.4351, lng: 78.4569, hours: "12:00 PM – 3:30 PM", price: 65, detail: "Veg meals ₹65 · Egg meals ₹79" },
  // Bengaluru
  { id: "bp1", kind: "print", name: "ITPL Road Prints", area: "Whitefield", lat: 12.9862, lng: 77.7355, hours: "8:30 AM – 9:30 PM", price: 2, detail: "B&W ₹2/page · Colour ₹10 · Passport photos" },
  { id: "bp2", kind: "print", name: "E-City Print Point", area: "Electronic City", lat: 12.8468, lng: 77.6619, hours: "8:00 AM – 9:00 PM", price: 2, detail: "B&W ₹2/page · Prints from WhatsApp or email" },
  { id: "bp3", kind: "print", name: "Forum Lane Copy Centre", area: "Koramangala", lat: 12.9349, lng: 77.6168, hours: "9:00 AM – 9:30 PM", price: 2, detail: "B&W ₹2/page · Lamination" },
  { id: "bf1", kind: "food", name: "Namma Darshini", area: "Whitefield", lat: 12.9855, lng: 77.7368, hours: "6:30 AM – 4:00 PM", price: 50, detail: "Idli, dosa, rice bath · Plate from ₹35" },
  { id: "bf2", kind: "food", name: "Sagar Meals", area: "Electronic City", lat: 12.8449, lng: 77.6631, hours: "12:00 PM – 3:30 PM", price: 75, detail: "South Indian meals ₹75" },
  // Chennai
  { id: "cp1", kind: "print", name: "OMR Copy & Prints", area: "Sholinganallur", lat: 12.9004, lng: 80.2268, hours: "8:30 AM – 9:30 PM", price: 2, detail: "B&W ₹2/page · Colour ₹10 · Passport photos" },
  { id: "cp2", kind: "print", name: "Estate Road Copy Shop", area: "Guindy", lat: 13.0102, lng: 80.2139, hours: "8:00 AM – 9:00 PM", price: 2, detail: "B&W ₹2/page · Scan and email" },
  { id: "cp3", kind: "print", name: "Perungudi Digital Prints", area: "Perungudi", lat: 12.9641, lng: 80.2449, hours: "9:00 AM – 9:00 PM", price: 2, detail: "B&W ₹2/page · Lamination" },
  { id: "cf1", kind: "food", name: "Amma Tiffin Kadai", area: "Sholinganallur", lat: 12.9018, lng: 80.2291, hours: "6:30 AM – 11:30 AM", price: 40, detail: "Idli, pongal, vada · Plate from ₹30" },
  { id: "cf2", kind: "food", name: "Guindy Mess", area: "Guindy", lat: 13.0093, lng: 80.2151, hours: "12:00 PM – 3:30 PM", price: 70, detail: "Unlimited veg meals ₹70" },
  // Vijayawada / Vizag
  { id: "ap1", kind: "print", name: "Bandar Road Prints", area: "Benz Circle", lat: 16.4988, lng: 80.6541, hours: "8:30 AM – 9:30 PM", price: 2, detail: "B&W ₹2/page · Passport photos" },
  { id: "ap2", kind: "print", name: "Governorpet Print House", area: "Governorpet", lat: 16.5127, lng: 80.6262, hours: "9:00 AM – 9:00 PM", price: 2, detail: "B&W ₹2/page · Lamination" },
  { id: "ap3", kind: "print", name: "IT Hill Prints", area: "Rushikonda", lat: 17.7809, lng: 83.3832, hours: "9:00 AM – 8:30 PM", price: 2, detail: "B&W ₹2/page · Prints from WhatsApp" },
  { id: "ap4", kind: "print", name: "RTC Complex Copy Point", area: "Dwaraka Nagar", lat: 17.7271, lng: 83.3069, hours: "8:00 AM – 9:30 PM", price: 2, detail: "B&W ₹2/page · Colour ₹10" },
  { id: "af1", kind: "food", name: "Benz Circle Tiffins", area: "Benz Circle", lat: 16.4969, lng: 80.6571, hours: "6:30 AM – 11:30 AM", price: 40, detail: "Idli, dosa, punugulu · Plate from ₹30" },
  { id: "af2", kind: "food", name: "Beach Road Meals", area: "Rushikonda", lat: 17.7831, lng: 83.3861, hours: "12:00 PM – 3:30 PM", price: 70, detail: "Andhra meals ₹70" },
];

/** How far from a city centre a sample place can be and still belong to that city. */
const CITY_RADIUS_KM = 60;
/** The places of the active city. */
export const cityPlaces = () => PLACES.filter((p) => activeCity().centres.some((c) => straightKm(c, p) <= CITY_RADIUS_KM));

export const PRINT_MAX_RATE = 2;
export const FOOD_MAX_PRICE = 80;

/** The spec's 7:30 AM checklist. */
export const MORNING_CHECKLIST = ["2 Resume Copies", "Aadhaar Photo ID", "2 Passport Photos", "Formal Attire & Shoes"];
/** What the four fixed items already cover, so "Printed resume" is not listed twice. */
const COVERED = /resume|\bcv\b|photo\s*id|government|aadhaar|\bpan\b|passport|photo/i;
/**
 * The checklist for one drive: the four everyday items, then anything else this drive
 * asks candidates to carry (marksheets, certificates), so "100% ready" means ready for it.
 */
export function checklistFor(documents: string[] | undefined): string[] {
  const extras = (documents ?? []).map((d) => d.trim()).filter((d) => d && !COVERED.test(d));
  return [...MORNING_CHECKLIST, ...extras.filter((d, i) => extras.indexOf(d) === i)].slice(0, 10);
}
