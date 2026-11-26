import africell from "@/assets/operator-cards/africell.webp";
import airtel from "@/assets/operator-cards/airtel.webp";
import bimpli from "@/assets/operator-cards/bimpli.webp";
import capitec from "@/assets/operator-cards/capitec.webp";
import ecobank from "@/assets/operator-cards/ecobank.webp";
import equitel from "@/assets/operator-cards/equitel.webp";
import fnb from "@/assets/operator-cards/fnb.webp";
import flooz from "@/assets/operator-cards/flooz.webp";
import kesh from "@/assets/operator-cards/kesh.webp";
import misByYas from "@/assets/operator-cards/mis-by-yas.webp";
import mobicash from "@/assets/operator-cards/mobicash.webp";
import moov from "@/assets/operator-cards/moov.webp";
import mpesa from "@/assets/operator-cards/mpesa.webp";
import mtn from "@/assets/operator-cards/mtn.webp";
import orange from "@/assets/operator-cards/orange.webp";
import rawbank from "@/assets/operator-cards/rawbank.webp";
import safaricom from "@/assets/operator-cards/safaricom.webp";
import telma from "@/assets/operator-cards/telma.webp";
import tigoCash from "@/assets/operator-cards/tigo-cash.webp";
import uba from "@/assets/operator-cards/uba.webp";
import vodacom from "@/assets/operator-cards/vodacom.webp";
import wari from "@/assets/operator-cards/wari.webp";
import wave from "@/assets/operator-cards/wave.webp";
import zantel from "@/assets/operator-cards/zantel.webp";
import zikCash from "@/assets/operator-cards/zikcash.webp";

export const OPERATOR_SHOWCASE = [
  { id: "mtn", name: "MTN Mobile Money", region: "Afrique", image: mtn, width: 292, height: 153 },
  { id: "orange", name: "Orange Money", region: "Afrique", image: orange, width: 290, height: 153 },
  { id: "airtel", name: "Airtel Money", region: "Afrique", image: airtel, width: 280, height: 153 },
  { id: "moov", name: "Moov Money", region: "Afrique", image: moov, width: 292, height: 153 },
  { id: "wave", name: "Wave", region: "Afrique de l’Ouest", image: wave, width: 285, height: 153 },
  { id: "vodacom", name: "Vodacom M-Pesa", region: "Afrique", image: vodacom, width: 292, height: 149 },
  { id: "mpesa", name: "M-Pesa", region: "Kenya", image: mpesa, width: 290, height: 149 },
  { id: "tigo-cash", name: "Tigo Cash", region: "Afrique de l’Ouest", image: tigoCash, width: 280, height: 149 },
  { id: "africell", name: "Africell Money", region: "Afrique", image: africell, width: 292, height: 149 },
  { id: "zantel", name: "Zantel Money", region: "Tanzanie", image: zantel, width: 285, height: 149 },
  { id: "safaricom", name: "Safaricom M-Pesa", region: "Kenya", image: safaricom, width: 292, height: 132 },
  { id: "equitel", name: "Equitel", region: "Kenya", image: equitel, width: 290, height: 132 },
  { id: "telma", name: "Telma Money", region: "Madagascar", image: telma, width: 280, height: 132 },
  { id: "flooz", name: "Flooz", region: "Côte d’Ivoire", image: flooz, width: 292, height: 132 },
  { id: "mobicash", name: "Mobicash", region: "RDC", image: mobicash, width: 285, height: 132 },
  { id: "rawbank", name: "Rawbank Mobile", region: "RDC", image: rawbank, width: 292, height: 128 },
  { id: "ecobank", name: "Ecobank Mobile", region: "Afrique centrale", image: ecobank, width: 290, height: 128 },
  { id: "uba", name: "UBA Mobile Money", region: "Afrique", image: uba, width: 280, height: 128 },
  { id: "fnb", name: "FNB Mobile Money", region: "Afrique du Sud", image: fnb, width: 292, height: 128 },
  { id: "capitec", name: "Capitec Pay", region: "Afrique du Sud", image: capitec, width: 285, height: 128 },
  { id: "kesh", name: "Kesh", region: "Sénégal", image: kesh, width: 292, height: 118 },
  { id: "wari", name: "Wari", region: "Bénin", image: wari, width: 290, height: 118 },
  { id: "mis-by-yas", name: "Mis By Yas", region: "Afrique", image: misByYas, width: 280, height: 118 },
  { id: "zikcash", name: "ZikCash", region: "Sénégal", image: zikCash, width: 292, height: 118 },
  { id: "bimpli", name: "Bimpli", region: "Bénin", image: bimpli, width: 285, height: 118 },
] as const;
