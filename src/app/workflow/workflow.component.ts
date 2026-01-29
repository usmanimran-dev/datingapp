import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

interface WorkflowStep {
  id: number;
  title: string;
  description: string;
  actions: { label: string; route: string }[];
  status: 'core' | 'safety' | 'growth';
}

@Component({
  selector: 'app-workflow',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './workflow.component.html',
  styleUrls: ['./workflow.component.css']
})
export class WorkflowComponent {
  steps: WorkflowStep[] = [
    {
      id: 1,
      title: 'Onboarding & Trust Setup',
      description: 'Fast sign-up with verification prompts, location permissions, and privacy defaults.',
      status: 'core',
      actions: [
        { label: 'Sign Up', route: '/signup' },
        { label: 'Complete Profile', route: '/complete-profile' },
        { label: 'Verify Profile', route: '/verification' }
      ]
    },
    {
      id: 2,
      title: 'Profile Crafting',
      description: 'Showcase personality, interests, and photos. Encourage authenticity with prompts.',
      status: 'core',
      actions: [
        { label: 'Edit Profile', route: '/profile' },
        { label: 'Premium Features', route: '/premium' }
      ]
    },
    {
      id: 3,
      title: 'Match Discovery',
      description: 'Smart matchmaking using intent, interests, and location for better compatibility.',
      status: 'core',
      actions: [
        { label: 'Start Swiping', route: '/swipe' },
        { label: 'Daily Picks', route: '/retention' }
      ]
    },
    {
      id: 4,
      title: 'Messaging & Connection',
      description: 'Chat only after match, with icebreakers, media rules, and respectful boundaries.',
      status: 'core',
      actions: [
        { label: 'Open Chats', route: '/chat' },
        { label: 'Notifications', route: '/notifications' }
      ]
    },
    {
      id: 5,
      title: 'Safety & Moderation',
      description: 'Block/report flows, verification badges, and proactive safety reminders.',
      status: 'safety',
      actions: [
        { label: 'Safety Tools', route: '/verification' },
        { label: 'Admin Console', route: '/admin' }
      ]
    },
    {
      id: 6,
      title: 'Engagement & Retention',
      description: 'Daily rewards, streaks, and community prompts to keep energy high.',
      status: 'growth',
      actions: [
        { label: 'Retention Hub', route: '/retention' },
        { label: 'Premium Upgrades', route: '/premium' }
      ]
    }
  ];

  getBadge(step: WorkflowStep): string {
    switch (step.status) {
      case 'core':
        return 'Core Flow';
      case 'safety':
        return 'Safety';
      case 'growth':
        return 'Growth';
      default:
        return 'Step';
    }
  }

  getBadgeClass(step: WorkflowStep): string {
    return `badge-${step.status}`;
  }
}
