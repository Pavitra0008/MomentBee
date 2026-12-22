import { Injectable } from '@angular/core';

export interface StagedFile { id: string; file: File; }
export interface PortfolioStaging { files: StagedFile[]; selected?: string[]; }

@Injectable({ providedIn: 'root' })
export class PortfolioStagingService {
  private database?: Promise<IDBDatabase>;
  private open(): Promise<IDBDatabase> {
    if (!this.database) {
      this.database = new Promise((resolve, reject) => {
        const request = indexedDB.open('momentbee-portfolio-staging', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('drafts');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        request.onblocked = () => reject(new Error('Browser storage is blocked.'));
      });
      this.database.catch(() => { this.database = undefined; });
    }
    return this.database;
  }
  async read(owner: string): Promise<PortfolioStaging | undefined> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('drafts', 'readonly');
      const request = tx.objectStore('drafts').get(owner);
      request.onsuccess = () => resolve(request.result as PortfolioStaging | undefined);
      request.onerror = () => reject(request.error);
    });
  }
  async write(owner: string, state: PortfolioStaging): Promise<void> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('drafts', 'readwrite');
      const store = tx.objectStore('drafts');
      if (!state.files.length && state.selected === undefined) store.delete(owner);
      else store.put(state, owner);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }
}
