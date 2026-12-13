package com.artedgar.panel;

import java.util.HashMap;

public final class ObrasMap {
    private static final HashMap<String, String> MAP = new HashMap<>();

    static {
        MAP.put("La tregua del Pensamiento", "https://artedgarfernandez.github.io/imagenes/la-tregua-del-pensamiento-400.webp");
        MAP.put("Misterioso conocimiento", "https://artedgarfernandez.github.io/imagenes/misterioso-conocimiento-400.webp");
        MAP.put("Nahiara Azulada", "https://artedgarfernandez.github.io/imagenes/nahiara-azulada-400.webp");
        MAP.put("Soledad no deseada", "https://artedgarfernandez.github.io/imagenes/soledad-no-deseada-400.webp");
        MAP.put("Romero, Santa Cruz de Mora", "https://artedgarfernandez.github.io/imagenes/romero-400.webp");
        MAP.put("Autorretrato I", "https://artedgarfernandez.github.io/imagenes/autorretrato-i-400.webp");
        MAP.put("Autorretrato II", "https://artedgarfernandez.github.io/imagenes/autorretrato-ii-400.webp");
        MAP.put("Autorretrato III", "https://artedgarfernandez.github.io/imagenes/autorretrato-iii-400.webp");
        MAP.put("Autorretrato IV", "https://artedgarfernandez.github.io/imagenes/autorretrato-iv-400.webp");
        MAP.put("Autorretrato V", "https://artedgarfernandez.github.io/imagenes/autorretrato-v-400.webp");
        MAP.put("Autorretrato VI", "https://artedgarfernandez.github.io/imagenes/autorretrato-vi-400.webp");
        MAP.put("Autorretrato VII", "https://artedgarfernandez.github.io/imagenes/autorretrato-vii-400.webp");
        MAP.put("Autorretrato VIII", "https://artedgarfernandez.github.io/imagenes/autorretrato-viii-400.webp");
        MAP.put("Autorretrato IX", "https://artedgarfernandez.github.io/imagenes/autorretrato-ix-400.webp");
        MAP.put("Autorretrato X", "https://artedgarfernandez.github.io/imagenes/autorretrato-x-400.webp");
        MAP.put("Nahiara I", "https://artedgarfernandez.github.io/imagenes/nahiara-i-400.webp");
        MAP.put("Nahiara II", "https://artedgarfernandez.github.io/imagenes/nahiara-ii-1-400.webp");
        MAP.put("Nahiara III", "https://artedgarfernandez.github.io/imagenes/nahiara-iii-400.webp");
        MAP.put("Nahiara IV", "https://artedgarfernandez.github.io/imagenes/nahiara-iv-400.webp");
        MAP.put("Nahiara V", "https://artedgarfernandez.github.io/imagenes/nahiara-v-400.webp");
        MAP.put("Nahiara VI", "https://artedgarfernandez.github.io/imagenes/nahiara-vi-400.webp");
        MAP.put("Nahiara VII", "https://artedgarfernandez.github.io/imagenes/nahiara-vii-400.webp");
        MAP.put("Nahiara VIII", "https://artedgarfernandez.github.io/imagenes/nahiara-viii-400.webp");
        MAP.put("Nahiara IX", "https://artedgarfernandez.github.io/imagenes/nahiara-ix-400.webp");
        MAP.put("Nahiara X", "https://artedgarfernandez.github.io/imagenes/nahiara-x-400.webp");
        MAP.put("Nahiara XI", "https://artedgarfernandez.github.io/imagenes/nahiara-xi-400.webp");
        MAP.put("Nahiara XII", "https://artedgarfernandez.github.io/imagenes/nahiara-xii-1-400.webp");
        MAP.put("Mujer en una silla", "https://artedgarfernandez.github.io/imagenes/mujer-en-una-silla-1-400.webp");
        MAP.put("Abuelo de Alvana", "https://artedgarfernandez.github.io/imagenes/abuelo-de-alvana-400.webp");
        MAP.put("Ali", "https://artedgarfernandez.github.io/imagenes/ali-400.webp");
        MAP.put("Andrés y Alvana I", "https://artedgarfernandez.github.io/imagenes/andres-y-alvana-i-400.webp");
        MAP.put("Andrés y Alvana II", "https://artedgarfernandez.github.io/imagenes/andres-y-alvana-ii-400.webp");
        MAP.put("Andrés y su bebé", "https://artedgarfernandez.github.io/imagenes/andres-y-su-bebe-400.webp");
        MAP.put("Bebé", "https://artedgarfernandez.github.io/imagenes/bebe-400.webp");
        MAP.put("Edgar de niño", "https://artedgarfernandez.github.io/imagenes/edgar-de-nino-400.webp");
        MAP.put("Paulin, 7 años", "https://artedgarfernandez.github.io/imagenes/paulin-7-anos-400.webp");
        MAP.put("Socci", "https://artedgarfernandez.github.io/imagenes/socci-400.webp");
        MAP.put("Bacon", "https://artedgarfernandez.github.io/imagenes/bacon-400.webp");
        MAP.put("Búho", "https://artedgarfernandez.github.io/imagenes/buho-400.webp");
        MAP.put("Diseño de dibujos", "https://artedgarfernandez.github.io/imagenes/diseno-dibujos-400.webp");
        MAP.put("Dos enamorados", "https://artedgarfernandez.github.io/imagenes/dos-enamorados-1-400.webp");
        MAP.put("Mis manos", "https://artedgarfernandez.github.io/imagenes/mis-manos-1-400.webp");
    }

    private ObrasMap() { }

    public static String imagen(String titulo) {
        return MAP.get(titulo);
    }
}
