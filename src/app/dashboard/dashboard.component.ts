import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { UserService, User } from '../servicecheck.service';
import { Observable, tap, catchError, of } from 'rxjs';
import { Router } from '@angular/router';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css'],
})
export class DashboardComponent implements OnInit {
  users$!: Observable<User[]>;
  private router = inject(Router);

  constructor(private userService: UserService) { }

  ngOnInit(): void {
    console.log('DashboardComponent initialized');
    this.users$ = this.userService.getUsers().pipe(
      tap(users => console.log('Users fetched successfully:', users)),
      catchError(err => {
        console.error('Error fetching users from Firestore:', err);
        return of([]);
      })
    );
  }

  openChat(user: User) {
    this.router.navigate(['/chat'], { state: { user } });
  }
}
