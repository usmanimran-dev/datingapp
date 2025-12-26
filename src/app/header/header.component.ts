import { Component, inject } from '@angular/core';
import { RouterLink, Router } from '@angular/router';
import { UserService } from '../servicecheck.service';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink, CommonModule],
  templateUrl: './header.component.html',
  styleUrl: './header.component.css'
})
export class HeaderComponent {
  userService = inject(UserService);
  private router = inject(Router);

  user$ = this.userService.user$;

  async logout() {
    await this.userService.logout();
    this.router.navigate(['/login']);
  }
}
