import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class LocalDataService {
  getCollection<T>(key: string): T[] {
    const raw = localStorage.getItem(key);
    if (!raw) {
      return [];
    }
    try {
      return JSON.parse(raw) as T[];
    } catch {
      return [];
    }
  }

  setCollection<T>(key: string, data: T[]): void {
    localStorage.setItem(key, JSON.stringify(data));
  }

  addItem<T extends { id?: string }>(key: string, item: T): T {
    const collection = this.getCollection<T>(key);
    const id = item.id || this.generateId();
    const newItem = { ...item, id } as T;
    collection.push(newItem);
    this.setCollection(key, collection);
    return newItem;
  }

  updateItem<T extends { id?: string }>(key: string, id: string, updates: Partial<T>): T | null {
    const collection = this.getCollection<T>(key);
    const index = collection.findIndex(entry => entry.id === id);
    if (index === -1) {
      return null;
    }
    collection[index] = { ...collection[index], ...updates } as T;
    this.setCollection(key, collection);
    return collection[index];
  }

  removeItem<T extends { id?: string }>(key: string, id: string): void {
    const collection = this.getCollection<T>(key).filter(entry => entry.id !== id);
    this.setCollection(key, collection);
  }

  upsertItem<T extends { id?: string }>(key: string, item: T): T {
    if (!item.id) {
      return this.addItem(key, item);
    }
    const updated = this.updateItem(key, item.id, item);
    return (updated || this.addItem(key, item)) as T;
  }

  private generateId(): string {
    return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
  }
}
