import { Routes } from '@angular/router';
import { ProfileComponent } from './profile/profile.component';
import { DashboardComponent } from './dashboard/dashboard.component';
import { LoginComponent } from './login/login.component';
import { ChatComponent } from './chat/chat.component';
import { SignupComponent } from './signup/signup.component';
import { CompleteProfileComponent } from './complete-profile/complete-profile.component';
import { SwipeComponent } from './swipe/swipe.component';
import { VerificationComponent } from './verification/verification.component';
import { NotificationsComponent } from './notifications/notifications.component';
import { PremiumComponent } from './premium/premium.component';
import { RetentionComponent } from './retention/retention.component';
import { AdminDashboardComponent } from './admin-dashboard/admin-dashboard.component';
import { WorkflowComponent } from './workflow/workflow.component';

export const routes: Routes = [
  { path: '', redirectTo: 'swipe', pathMatch: 'full' },
  { path: 'dashboard', component: DashboardComponent },
  { path: 'swipe', component: SwipeComponent },
  { path: 'profile', component: ProfileComponent },
  { path: 'login', component: LoginComponent },
  { path: 'signup', component: SignupComponent },
  { path: 'complete-profile', component: CompleteProfileComponent },
  { path: 'verification', component: VerificationComponent },
  { path: 'notifications', component: NotificationsComponent },
  { path: 'premium', component: PremiumComponent },
  { path: 'retention', component: RetentionComponent },
  { path: 'admin', component: AdminDashboardComponent },
  { path: 'workflow', component: WorkflowComponent },
  { path: 'chat', component: ChatComponent },
];
