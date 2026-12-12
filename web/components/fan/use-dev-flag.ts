"use client";

import { useSyncExternalStore } from "react";

// true doar când adresa are ?dev=1. Nu depinde de DEMO_MODE, ca juriul să nu vadă niciodată uneltele de test.
// Pe server (unde nu există `window`) răspunsul e mereu false.
const subscribe = () => () => {};
const getDev = () => new URLSearchParams(window.location.search).get("dev") === "1";
const getServerDev = () => false;

export function useDevFlag() {
  return useSyncExternalStore(subscribe, getDev, getServerDev);
}
