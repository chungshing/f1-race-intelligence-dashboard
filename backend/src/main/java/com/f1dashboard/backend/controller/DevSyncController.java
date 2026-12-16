package com.f1dashboard.backend.controller;

import com.f1dashboard.backend.service.F1SyncScheduler;

import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Profile("dev")
@RestController
@RequestMapping("/api/dev")
public class DevSyncController {

    private final F1SyncScheduler syncScheduler;

    public DevSyncController(F1SyncScheduler syncScheduler) {
        this.syncScheduler = syncScheduler;
    }

    @GetMapping("/force-sync")
    public org.springframework.http.ResponseEntity<String> triggerManualSync() {
        if (!syncScheduler.reserveSyncRun()) {
            return org.springframework.http.ResponseEntity.status(409).body("A pipeline sync is already running.");
        }
        syncScheduler.syncDataPipeline();
        return org.springframework.http.ResponseEntity.accepted()
                .body("Sync accepted. Check /api/v1/automation/status for completion.");
    }
}
