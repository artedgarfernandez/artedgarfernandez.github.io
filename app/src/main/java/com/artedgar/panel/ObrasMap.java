package com.artedgar.panel;

import java.util.HashMap;

public final class ObrasMap {
    private static final HashMap<String, String> MAP = new HashMap<>();

    static {
        MAP.put("La tregua del Pensamiento", "https://artedgarfernandez.com/imagenes/la-tregua-del-pensamiento-400.webp");
        MAP.put("Misterioso conocimiento", "https://artedgarfernandez.com/imagenes/misterioso-conocimiento-400.webp");
        MAP.put("Nahiara Azulada", "https://artedgarfernandez.com/imagenes/nahiara-azulada-400.webp");
        MAP.put("Soledad no deseada", "https://artedgarfernandez.com/imagenes/soledad-no-deseada-400.webp");
        MAP.put("Romero, Santa Cruz de Mora", "https://artedgarfernandez.com/imagenes/romero-400.webp");
        MAP.put("Autorretrato I", "https://artedgarfernandez.com/imagenes/autorretrato-i-400.webp");
        MAP.put("Autorretrato II", "https://artedgarfernandez.com/imagenes/autorretrato-ii-400.webp");
        MAP.put("Autorretrato III", "https://artedgarfernandez.com/imagenes/autorretrato-iii-400.webp");
        MAP.put("Autorretrato IV", "https://artedgarfernandez.com/imagenes/autorretrato-iv-400.webp");
        MAP.put("Autorretrato V", "https://artedgarfernandez.com/imagenes/autorretrato-v-400.webp");
        MAP.put("Autorretrato VI", "https://artedgarfernandez.com/imagenes/autorretrato-vi-400.webp");
        MAP.put("Autorretrato VII", "https://artedgarfernandez.com/imagenes/autorretrato-vii-400.webp");
        MAP.put("Autorretrato VIII", "https://artedgarfernandez.com/imagenes/autorretrato-viii-400.webp");
        MAP.put("Autorretrato IX", "https://artedgarfernandez.com/imagenes/autorretrato-ix-400.webp");
        MAP.put("Autorretrato X", "https://artedgarfernandez.com/imagenes/autorretrato-x-400.webp");
        MAP.put("Nahiara I", "https://artedgarfernandez.com/imagenes/nahiara-i-400.webp");
        MAP.put("Nahiara II", "https://artedgarfernandez.com/imagenes/nahiara-ii-1-400.webp");
        MAP.put("Nahiara III", "https://artedgarfernandez.com/imagenes/nahiara-iii-400.webp");
        MAP.put("Nahiara IV", "https://artedgarfernandez.com/imagenes/nahiara-iv-400.webp");
        MAP.put("Nahiara V", "https://artedgarfernandez.com/imagenes/nahiara-v-400.webp");
        MAP.put("Nahiara VI", "https://artedgarfernandez.com/imagenes/nahiara-vi-400.webp");
        MAP.put("Nahiara VII", "https://artedgarfernandez.com/imagenes/nahiara-vii-400.webp");
        MAP.put("Nahiara VIII", "https://artedgarfernandez.com/imagenes/nahiara-viii-400.webp");
        MAP.put("Nahiara IX", "https://artedgarfernandez.com/imagenes/nahiara-ix-400.webp");
        MAP.put("Nahiara X", "https://artedgarfernandez.com/imagenes/nahiara-x-400.webp");
        MAP.put("Nahiara XI", "https://artedgarfernandez.com/imagenes/nahiara-xi-400.webp");
        MAP.put("Nahiara XII", "https://artedgarfernandez.com/imagenes/nahiara-xii-1-400.webp");
        MAP.put("Mujer en una silla", "https://artedgarfernandez.com/imagenes/mujer-en-una-silla-1-400.webp");
        MAP.put("Abuelo de Alvana", "https://artedgarfernandez.com/imagenes/abuelo-de-alvana-400.webp");
        MAP.put("Ali", "https://artedgarfernandez.com/imagenes/ali-400.webp");
        MAP.put("Andrés y Alvana I", "https://artedgarfernandez.com/imagenes/andres-y-alvana-i-400.webp");
        MAP.put("Andrés y Alvana II", "https://artedgarfernandez.com/imagenes/andres-y-alvana-ii-400.webp");
        MAP.put("Andrés y su bebé", "https://artedgarfernandez.com/imagenes/andres-y-su-bebe-400.webp");
        MAP.put("Bebé", "https://artedgarfernandez.com/imagenes/bebe-400.webp");
        MAP.put("Edgar de niño", "https://artedgarfernandez.com/imagenes/edgar-de-nino-400.webp");
        MAP.put("Paulin, 7 años", "https://artedgarfernandez.com/imagenes/paulin-7-anos-400.webp");
        MAP.put("Socci", "https://artedgarfernandez.com/imagenes/socci-400.webp");
        MAP.put("Bacon", "https://artedgarfernandez.com/imagenes/bacon-400.webp");
        MAP.put("Búho", "https://artedgarfernandez.com/imagenes/buho-400.webp");
        MAP.put("Diseño de dibujos", "https://artedgarfernandez.com/imagenes/diseno-dibujos-400.webp");
        MAP.put("Dos enamorados", "https://artedgarfernandez.com/imagenes/dos-enamorados-1-400.webp");
        MAP.put("Mis manos", "https://artedgarfernandez.com/imagenes/mis-manos-1-400.webp");
    }

    private ObrasMap() { }

    public static String imagen(String titulo) {
        return MAP.get(titulo);
    }
}
