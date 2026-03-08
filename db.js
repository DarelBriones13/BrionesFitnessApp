// IndexedDB Database Manager
// This ensures your data persists and never resets

class WorkoutDB {
    constructor() {
        this.dbName = 'WorkoutSplitsDB';
        this.version = 1;
        this.db = null;
    }

    // Initialize database
    async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.version);

            request.onerror = () => {
                console.error('Database failed to open');
                reject(request.error);
            };

            request.onsuccess = () => {
                this.db = request.result;
                console.log('Database opened successfully');
                resolve(this.db);
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;

                // Create object stores (tables)
                if (!db.objectStoreNames.contains('workouts')) {
                    db.createObjectStore('workouts', { keyPath: 'id' });
                }
                if (!db.objectStoreNames.contains('profile')) {
                    db.createObjectStore('profile', { keyPath: 'id' });
                }
                if (!db.objectStoreNames.contains('prs')) {
                    db.createObjectStore('prs', { keyPath: 'id', autoIncrement: true });
                }
                if (!db.objectStoreNames.contains('workoutHistory')) {
                    db.createObjectStore('workoutHistory', { keyPath: 'id', autoIncrement: true });
                }
                if (!db.objectStoreNames.contains('measurements')) {
                    db.createObjectStore('measurements', { keyPath: 'id', autoIncrement: true });
                }
                if (!db.objectStoreNames.contains('settings')) {
                    db.createObjectStore('settings', { keyPath: 'id' });
                }

                console.log('Database setup complete');
            };
        });
    }

    // Generic save method
    async save(storeName, data) {
        if (!this.db) {
            console.error('Database not initialized');
            return null;
        }
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([storeName], 'readwrite');
            const objectStore = transaction.objectStore(storeName);
            const request = objectStore.put(data);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    // Generic get method
    async get(storeName, id) {
        if (!this.db) {
            console.error('Database not initialized');
            return null;
        }
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([storeName], 'readonly');
            const objectStore = transaction.objectStore(storeName);
            const request = objectStore.get(id);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    // Get all records from a store
    async getAll(storeName) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([storeName], 'readonly');
            const objectStore = transaction.objectStore(storeName);
            const request = objectStore.getAll();

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    // Delete a record
    async delete(storeName, id) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([storeName], 'readwrite');
            const objectStore = transaction.objectStore(storeName);
            const request = objectStore.delete(id);

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }

    // Clear all data from a store
    async clear(storeName) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([storeName], 'readwrite');
            const objectStore = transaction.objectStore(storeName);
            const request = objectStore.clear();

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }

    // Save workouts
    async saveWorkouts(workouts) {
        return this.save('workouts', { id: 'main', data: workouts });
    }

    // Get workouts
    async getWorkouts() {
        const result = await this.get('workouts', 'main');
        return result ? result.data : null;
    }

    // Save profile
    async saveProfile(profile) {
        return this.save('profile', { id: 'main', data: profile });
    }

    // Get profile
    async getProfile() {
        const result = await this.get('profile', 'main');
        return result ? result.data : null;
    }

    // Save PR
    async savePR(exerciseName, weight, reps, date) {
        return this.save('prs', {
            id: Date.now(),
            exerciseName,
            weight,
            reps,
            date: date || new Date().toISOString()
        });
    }

    // Get all PRs
    async getAllPRs() {
        return this.getAll('prs');
    }

    // Get PRs for specific exercise
    async getPRsForExercise(exerciseName) {
        const allPRs = await this.getAllPRs();
        return allPRs.filter(pr => pr.exerciseName === exerciseName);
    }

    // Save workout history
    async saveWorkoutHistory(workout) {
        return this.save('workoutHistory', {
            id: Date.now(),
            ...workout
        });
    }

    // Get all workout history
    async getWorkoutHistory() {
        return this.getAll('workoutHistory');
    }

    // Save measurement
    async saveMeasurement(measurement) {
        return this.save('measurements', {
            id: Date.now(),
            ...measurement
        });
    }

    // Get all measurements
    async getMeasurements() {
        const measurements = await this.getAll('measurements');
        return measurements.sort((a, b) => new Date(b.date) - new Date(a.date));
    }

    // Save settings
    async saveSettings(settings) {
        return this.save('settings', { id: 'main', data: settings });
    }

    // Get settings
    async getSettings() {
        const result = await this.get('settings', 'main');
        return result ? result.data : null;
    }

    // Export all data
    async exportAllData() {
        const workouts = await this.getWorkouts();
        const profile = await this.getProfile();
        const prs = await this.getAllPRs();
        const workoutHistory = await this.getWorkoutHistory();
        const measurements = await this.getMeasurements();
        const settings = await this.getSettings();

        return {
            workouts,
            profile,
            prs,
            workoutHistory,
            measurements,
            settings,
            exportDate: new Date().toISOString(),
            version: '2.0'
        };
    }

    // Import all data
    async importAllData(data) {
        try {
            if (data.workouts) await this.saveWorkouts(data.workouts);
            if (data.profile) await this.saveProfile(data.profile);
            if (data.settings) await this.saveSettings(data.settings);

            // Import PRs
            if (data.prs && Array.isArray(data.prs)) {
                for (const pr of data.prs) {
                    await this.savePR(pr.exerciseName, pr.weight, pr.reps, pr.date);
                }
            }

            // Import workout history
            if (data.workoutHistory && Array.isArray(data.workoutHistory)) {
                for (const workout of data.workoutHistory) {
                    await this.saveWorkoutHistory(workout);
                }
            }

            // Import measurements
            if (data.measurements && Array.isArray(data.measurements)) {
                for (const measurement of data.measurements) {
                    await this.saveMeasurement(measurement);
                }
            }

            return true;
        } catch (error) {
            console.error('Import failed:', error);
            return false;
        }
    }

    // Clear all data
    async clearAllData() {
        await this.clear('workouts');
        await this.clear('profile');
        await this.clear('prs');
        await this.clear('workoutHistory');
        await this.clear('measurements');
        await this.clear('settings');
    }

    // Migrate from LocalStorage to IndexedDB
    async migrateFromLocalStorage() {
        console.log('Checking for LocalStorage data to migrate...');

        // Migrate workouts
        const workouts = localStorage.getItem('workouts');
        if (workouts) {
            await this.saveWorkouts(JSON.parse(workouts));
            console.log('Migrated workouts');
        }

        // Migrate profile
        const profile = localStorage.getItem('profile');
        if (profile) {
            await this.saveProfile(JSON.parse(profile));
            console.log('Migrated profile');
        }

        // Migrate PRs
        const prs = localStorage.getItem('prs');
        if (prs) {
            const prsData = JSON.parse(prs);
            for (const [exerciseName, records] of Object.entries(prsData)) {
                for (const record of records) {
                    await this.savePR(exerciseName, record.weight, record.reps, record.date);
                }
            }
            console.log('Migrated PRs');
        }

        // Migrate workout history
        const workoutHistory = localStorage.getItem('workoutHistory');
        if (workoutHistory) {
            const history = JSON.parse(workoutHistory);
            for (const workout of history) {
                await this.saveWorkoutHistory(workout);
            }
            console.log('Migrated workout history');
        }

        // Migrate measurements
        const measurements = localStorage.getItem('measurements');
        if (measurements) {
            const measurementsData = JSON.parse(measurements);
            for (const measurement of measurementsData) {
                await this.saveMeasurement(measurement);
            }
            console.log('Migrated measurements');
        }

        // Migrate theme
        const theme = localStorage.getItem('theme');
        if (theme) {
            await this.saveSettings({ theme });
            console.log('Migrated theme');
        }

        console.log('Migration complete!');
    }
}

// Create global database instance
const workoutDB = new WorkoutDB();

// Initialize database when script loads
(async () => {
    try {
        await workoutDB.init();
        console.log('✅ Database ready!');
        
        // Migrate data from LocalStorage if exists
        await workoutDB.migrateFromLocalStorage();
    } catch (error) {
        console.error('❌ Database initialization failed:', error);
    }
})();
