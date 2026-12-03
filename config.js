// 系統基本設定（以後要新增設備或修改節次，只要改這個檔案即可）
const APP_CONFIG = {
  title: "平板車線上預約系統",
  subtitle: "免紙本・即時看空堂・避免撞期",
  // 開放預約的設備清單
  resources: [
    { id: "cart-3", name: "3號平板車" },
    { id: "cart-4", name: "4號平板車" },
    { id: "cart-5", name: "5號平板車" }
  ],
  // 學校節次清單（依時間順序排列）
  periods: [
    { id: "p0", name: "早自習", short: "早" },
    { id: "p1", name: "第一節", short: "一" },
    { id: "p2", name: "第二節", short: "二" },
    { id: "p3", name: "第三節", short: "三" },
    { id: "p4", name: "第四節", short: "四" },
    { id: "p5", name: "午休",   short: "午" },
    { id: "p6", name: "第五節", short: "五" },
    { id: "p7", name: "第六節", short: "六" },
    { id: "p8", name: "第七節", short: "七" }
  ],
  // 下一步建立你自己的 Firebase 專案後，再把設定貼進這裡
 // Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyCsr63PyGR4YTuhr4ODTVJ_z0YLuM3AJeA",
  authDomain: "my-school-booking.firebaseapp.com",
  projectId: "my-school-booking",
  storageBucket: "my-school-booking.firebasestorage.app",
  messagingSenderId: "592408553989",
  appId: "1:592408553989:web:02d4a461eedffc5ffc0a6c",
  measurementId: "G-DWYLS859WR"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
  // 管理員 Email 白名單（小寫）
  adminEmails: [
    "mis@ml.lsps.tyc.edu.tw"
  ]
};
