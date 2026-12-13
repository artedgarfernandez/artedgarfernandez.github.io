package com.artedgar.panel;

import android.app.job.JobParameters;
import android.app.job.JobService;

public class CheckJobService extends JobService {
    @Override
    public boolean onStartJob(final JobParameters params) {
        new Thread(new Runnable() {
            @Override
            public void run() {
                PanelWatch.comprobar(CheckJobService.this);
                PanelWatch.resumenDiario(CheckJobService.this);
                jobFinished(params, false);
            }
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return true;
    }
}
