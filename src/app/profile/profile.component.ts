import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.css']
})
export class ProfileComponent {

  profileData: any;

  constructor(private router: Router) {
    const nav = this.router.getCurrentNavigation();
    this.profileData = nav?.extras.state?.['data']; // this is the selected user
  }

  gotoChat(): void {
    this.router.navigate(['/chat'], { state: { user: this.profileData } });
  }
}
