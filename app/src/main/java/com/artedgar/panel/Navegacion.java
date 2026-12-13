package com.artedgar.panel;

import android.app.Activity;
import android.content.Intent;
import android.view.MenuItem;

import com.google.android.material.bottomnavigation.BottomNavigationView;

public final class Navegacion {
    private Navegacion() { }

    public static BottomNavigationView crear(final Activity a, int seleccionado) {
        BottomNavigationView nav = new BottomNavigationView(a);
        nav.inflateMenu(R.menu.menu_bottom);
        nav.setSelectedItemId(seleccionado);
        nav.setOnItemSelectedListener(new BottomNavigationView.OnItemSelectedListener() {
            @Override
            public boolean onNavigationItemSelected(MenuItem item) {
                int id = item.getItemId();
                if (id == R.id.nav_hoy) {
                    if (!(a instanceof HoyActivity)) a.startActivity(new Intent(a, HoyActivity.class));
                    return true;
                }
                if (id == R.id.nav_panel) {
                    if (!(a instanceof MainActivity)) a.startActivity(new Intent(a, MainActivity.class));
                    return true;
                }
                if (id == R.id.nav_historial) {
                    if (!(a instanceof HistorialActivity)) a.startActivity(new Intent(a, HistorialActivity.class));
                    return true;
                }
                if (id == R.id.nav_ajustes) {
                    a.startActivity(new Intent(a, SettingsActivity.class));
                    return true;
                }
                return false;
            }
        });
        return nav;
    }
}
