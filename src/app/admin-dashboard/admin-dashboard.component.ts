import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

interface AdminUser {
  id: string;
  name: string;
  email: string;
  status: 'active' | 'suspended' | 'pending';
  reports: number;
  verified: boolean;
  lastActive: string;
}

interface ReportItem {
  id: string;
  reporter: string;
  reportedUser: string;
  reason: string;
  status: 'pending' | 'reviewed' | 'resolved';
  createdAt: string;
}

interface AnalyticsMetric {
  label: string;
  value: string;
  change: string;
  trend: 'up' | 'down';
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './admin-dashboard.component.html',
  styleUrls: ['./admin-dashboard.component.css']
})
export class AdminDashboardComponent implements OnInit {
  currentUser: any;
  isLoading = false;
  users: AdminUser[] = [];
  reports: ReportItem[] = [];
  metrics: AnalyticsMetric[] = [];

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit() {
    this.currentUser = this.authService.currentUser;
    if (!this.currentUser) {
      this.router.navigate(['/login']);
      return;
    }

    this.loadAdminData();
  }

  loadAdminData() {
    this.isLoading = true;

    this.metrics = [
      { label: 'Active Users', value: '12.4k', change: '+8.2%', trend: 'up' },
      { label: 'Daily Matches', value: '3.1k', change: '+4.5%', trend: 'up' },
      { label: 'Reports Pending', value: '87', change: '-12%', trend: 'down' },
      { label: 'Revenue', value: '$24.8k', change: '+15.3%', trend: 'up' }
    ];

    this.users = [
      { id: 'u1', name: 'Lena Howard', email: 'lena@example.com', status: 'active', reports: 0, verified: true, lastActive: '2m ago' },
      { id: 'u2', name: 'Marcus Lee', email: 'marcus@example.com', status: 'pending', reports: 1, verified: false, lastActive: '1h ago' },
      { id: 'u3', name: 'Ava Collins', email: 'ava@example.com', status: 'suspended', reports: 4, verified: true, lastActive: '3d ago' }
    ];

    this.reports = [
      { id: 'r1', reporter: 'Jade', reportedUser: 'Marcus Lee', reason: 'Spam messages', status: 'pending', createdAt: 'Today 09:20' },
      { id: 'r2', reporter: 'Noah', reportedUser: 'Ava Collins', reason: 'Harassment', status: 'reviewed', createdAt: 'Yesterday 16:10' },
      { id: 'r3', reporter: 'Sophia', reportedUser: 'Lena Howard', reason: 'Fake profile', status: 'pending', createdAt: 'Yesterday 11:45' }
    ];

    this.isLoading = false;
  }

  updateUserStatus(user: AdminUser, status: AdminUser['status']) {
    user.status = status;
  }

  resolveReport(report: ReportItem) {
    report.status = 'resolved';
  }

  reviewReport(report: ReportItem) {
    report.status = 'reviewed';
  }

  getTrendIcon(trend: AnalyticsMetric['trend']): string {
    return trend === 'up' ? '▲' : '▼';
  }

  getTrendClass(trend: AnalyticsMetric['trend']): string {
    return trend === 'up' ? 'trend-up' : 'trend-down';
  }
}
