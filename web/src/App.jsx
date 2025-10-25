// web/src/App.jsx
import React, { useEffect, useState } from "react";
import axios from "axios";
import { useTranslation } from "react-i18next";
import { Sparklines, SparklinesLine } from "react-sparklines";

// If VITE_API_BASE is not provided at build time, default to a relative base
// so the app will use the same origin (e.g. nginx) and therefore benefit
// from the /api proxy. If you do want an absolute API host at build-time,
// set VITE_API_BASE.
const API = import.meta.env.VITE_API_BASE ?? "";

const cardStyles = {
  container: {
    padding: "20px",
    borderRadius: "12px",
    background: "#ffffff",
    marginBottom: "16px",
    boxShadow: "0 2px 4px rgba(0,0,0,0.05)",
    transition: "transform 0.2s, box-shadow 0.2s",
    cursor: "pointer",
    border: "1px solid #f0f0f0",
    ":hover": {
      transform: "translateY(-2px)",
      boxShadow: "0 4px 8px rgba(0,0,0,0.1)"
    }
  },
  label: {
    fontSize: "14px",
    color: "#4B5563",
    fontWeight: 500,
    textTransform: "uppercase",
    letterSpacing: "0.5px",
    marginBottom: "8px"
  },
  value: {
    fontSize: "24px",
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: "4px"
  },
  hint: {
    fontSize: "13px",
    color: "#6B7280",
    fontStyle: "italic"
  }
};

function Card({ label, value, hint }) {
  return (
    <div style={cardStyles.container}>
      <div style={cardStyles.label}>{label}</div>
      <div style={cardStyles.value}>{value}</div>
      <div style={cardStyles.hint}>{hint}</div>
    </div>
  );
}

export default function App() {
  const { t, i18n } = useTranslation();
  const [states, setStates] = useState([{ id: 1, name: "Uttar Pradesh", code: "UP" }]); // seeded
  const [districts, setDistricts] = useState([]);
  const [selectedState, setSelectedState] = useState(1);
  const [selectedDistrict, setSelectedDistrict] = useState(null);
  const [yyyymm, setYyyymm] = useState(202504);
  const [data, setData] = useState(null);
  const [trend, setTrend] = useState([]);

  useEffect(() => {
    axios.get(`${API}/api/state/${selectedState}/districts`).then(r => setDistricts(r.data));
  }, [selectedState]);

  useEffect(() => {
    if (!selectedDistrict) return;
    axios.get(`${API}/api/district/${selectedDistrict}/month/${yyyymm}`).then(r => setData(r.data));
    axios.get(`${API}/api/district/${selectedDistrict}/trend?months=12`).then(r => setTrend(r.data));
  }, [selectedDistrict, yyyymm]);

  const tryLocate = async () => {
    if (!navigator.geolocation) {
      alert("Your browser doesn't support geolocation");
      return;
    }

    try {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 5000,
          maximumAge: 0
        });
      });

      const { latitude, longitude } = position.coords;
      console.log('Location detected:', latitude, longitude);
      
      // Query our backend's geo endpoint to find the district
      const response = await axios.get(`${API}/api/geo/point2district`, {
        params: { lat: latitude, lon: longitude }
      });
      
      console.log('District response:', response.data);
      if (response.data.district_id) {
        setSelectedDistrict(response.data.district_id);
        // Also ensure the state is set to UP (id: 1)
        setSelectedState(1);
      }
    } catch (error) {
      if (error.code === 1) { // Permission denied
        alert("Please allow location access to automatically find your district");
      } else if (error.code === 2) { // Position unavailable
        alert("Unable to determine your location. Please try again or select manually.");
      } else if (error.code === 3) { // Timeout
        alert("Location request timed out. Please try again or select manually.");
      } else if (error.response?.status === 404) {
        alert("Your location appears to be outside Uttar Pradesh. Please select your district manually.");
      } else {
        alert("Error detecting location. Please select your district from the dropdown.");
      }
      console.error("Geolocation error:", error);
    }
  };

  const appStyles = {
    container: {
      maxWidth: "800px",
      margin: "0 auto",
      padding: "24px",
      background: "#F9FAFB",
      minHeight: "100vh"
    },
    header: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: "24px",
      background: "#ffffff",
      padding: "16px 24px",
      borderRadius: "12px",
      boxShadow: "0 2px 4px rgba(0,0,0,0.05)"
    },
    title: {
      fontSize: "24px",
      fontWeight: "700",
      color: "#1F2937",
      letterSpacing: "-0.5px"
    },
    langButton: {
      padding: "8px 16px",
      borderRadius: "8px",
      border: "1px solid #E5E7EB",
      background: "#F3F4F6",
      color: "#374151",
      cursor: "pointer",
      transition: "all 0.2s",
      fontWeight: "500",
      ":hover": {
        background: "#E5E7EB"
      }
    },
    locateButton: {
      width: "100%",
      padding: "14px",
      background: "#047857",
      color: "#ffffff",
      borderRadius: "10px",
      border: "none",
      fontSize: "16px",
      fontWeight: "500",
      cursor: "pointer",
      transition: "background 0.2s",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      gap: "8px",
      marginBottom: "20px",
      ":hover": {
        background: "#065F46"
      }
    },
    selectionRow: {
      display: "flex",
      gap: "12px",
      marginBottom: "20px"
    },
    select: {
      flex: 1,
      padding: "12px",
      borderRadius: "8px",
      border: "1px solid #E5E7EB",
      background: "#ffffff",
      color: "#374151",
      fontSize: "15px",
      cursor: "pointer",
      outline: "none",
      ":focus": {
        borderColor: "#047857",
        boxShadow: "0 0 0 2px rgba(4,120,87,0.1)"
      }
    },
    monthInput: {
      width: "100%",
      padding: "12px",
      borderRadius: "8px",
      border: "1px solid #E5E7EB",
      background: "#ffffff",
      color: "#374151",
      fontSize: "15px",
      marginBottom: "24px",
      outline: "none",
      ":focus": {
        borderColor: "#047857",
        boxShadow: "0 0 0 2px rgba(4,120,87,0.1)"
      }
    }
  };

  return (
    <div style={appStyles.container}>
      <div style={appStyles.header}>
        <div style={appStyles.title}>{t("title")}</div>
        <button 
          style={appStyles.langButton}
          onClick={() => i18n.changeLanguage(i18n.language === "hi" ? "en" : "hi")}
        >
          {i18n.language === "hi" ? "EN" : "हिंदी"}
        </button>
      </div>

      <button style={appStyles.locateButton} onClick={tryLocate}>
        <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 8c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4zm8.94 3c-.46-4.17-3.77-7.48-7.94-7.94V1h-2v2.06C6.83 3.52 3.52 6.83 3.06 11H1v2h2.06c.46 4.17 3.77 7.48 7.94 7.94V23h2v-2.06c4.17-.46 7.48-3.77 7.94-7.94H23v-2h-2.06zM12 19c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z"/>
        </svg>
        {t("find_my_district")}
      </button>

      <div style={appStyles.selectionRow}>
        <select 
          value={selectedState} 
          onChange={e => setSelectedState(Number(e.target.value))}
          style={appStyles.select}
        >
          {states.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select 
          value={selectedDistrict ?? ""} 
          onChange={e => setSelectedDistrict(Number(e.target.value))}
          style={appStyles.select}
        >
          <option value="">{t("select_district")}</option>
          {districts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </div>

      <input 
        type="number" 
        value={yyyymm} 
        onChange={e => setYyyymm(Number(e.target.value))}
        style={appStyles.monthInput}
        placeholder="YYYYMM"
      />

      {data && (
        <>
          <h2 style={{ 
            fontSize: "20px", 
            fontWeight: "600", 
            color: "#1F2937",
            marginBottom: "20px",
            paddingBottom: "12px",
            borderBottom: "2px solid #E5E7EB"
          }}>
            {t("this_month")}
          </h2>
          
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "16px" }}>
            <Card 
              label={t("households")} 
              value={new Intl.NumberFormat('en-IN').format(data.households_worked ?? 0)} 
              hint="Parivaron ko kaam mila" 
            />
            <Card 
              label={t("person_days")} 
              value={new Intl.NumberFormat('en-IN').format(data.person_days ?? 0)} 
              hint="Kul dinon ka kaam" 
            />
            <Card 
              label={t("avg_days")} 
              value={new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 }).format(data.avg_days_per_household ?? 0)} 
              hint="Prati parivar" 
            />
            <Card 
              label={t("avg_wage")} 
              value={`₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(data.avg_wage ?? 0)}`} 
              hint="Prati din" 
            />
            <Card 
              label={t("pay_time")} 
              value={new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 }).format(data.median_payment_days ?? 0)} 
              hint="Din mein bhugtan" 
            />
            <Card 
              label={t("fto_ontime")} 
              value={`${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 }).format(data.fto_on_time_pct ?? 0)}%`} 
              hint="Samay par" 
            />
            <Card 
              label={t("assets")} 
              value={new Intl.NumberFormat('en-IN').format(data.assets_created ?? 0)} 
              hint="Bane hue kaam" 
            />
            <Card 
              label={t("agri_share")} 
              value={`${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 }).format(data.agri_allied_share_pct ?? 0)}%`} 
              hint="Krishi sambandhit" 
            />
          </div>

          <h2 style={{ 
            fontSize: "20px", 
            fontWeight: "600", 
            color: "#1F2937",
            margin: "32px 0 20px",
            paddingBottom: "12px",
            borderBottom: "2px solid #E5E7EB"
          }}>
            {t("trend_12m")}
          </h2>
          
          <div style={{ 
            background: "#ffffff", 
            padding: "24px", 
            borderRadius: "12px",
            boxShadow: "0 2px 4px rgba(0,0,0,0.05)",
            border: "1px solid #f0f0f0"
          }}>
            <Sparklines data={trend.map(p => p.person_days)} height={120}>
              <SparklinesLine style={{ fill: "none" }} color="#047857" />
            </Sparklines>
          </div>
        </>
      )}
    </div>
  );
}
