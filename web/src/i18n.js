// web/src/i18n.js
import i18n from "i18next";
import { initReactI18next } from "react-i18next";

const resources = {
  hi: {
    translation: {
      title: "Hamari Aawaz, Hamare Adhikaar",
      find_my_district: "Mera Zila Dhundhe",
      select_state: "Rajya Chune",
      select_district: "Zila Chune",
      households: "Kaam paane wale parivar",
      person_days: "Kul kaam ke din",
      avg_days: "Prati parivar ausat din",
      avg_wage: "Prati din mazdoori",
      pay_time: "Madhya bhugtan din",
      fto_ontime: "Samay par bhugtan (%)",
      assets: "Bane hue kaam",
      agri_share: "Krishi sambandhit (%)",
      this_month: "Is mahine",
      trend_12m: "12 mahine ka rujhan",
      vs_state: "Rajya ausat se tulna"
    }
  },
  en: { translation: { /* parallel keys */ } }
};

i18n.use(initReactI18next).init({
  resources, lng: "hi", fallbackLng: "hi", interpolation: { escapeValue: false }
});

export default i18n;
