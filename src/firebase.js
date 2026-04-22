import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyDq5Fx6HAeb7entRBTXrwp_-cQ7GL8FZog",
  authDomain: "tp-inf232.firebaseapp.com",
  projectId: "tp-inf232",
  databaseURL: "https://tp-inf232-default-rtdb.firebaseio.com/",
  storageBucket: "tp-inf232.firebasestorage.app",
  messagingSenderId: "918830621797",
  appId: "1:918830621797:web:2b23e711a93ac7ed24928c",
  measurementId: "G-MEEC4QDM84"
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);
