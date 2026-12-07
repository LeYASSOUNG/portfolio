import { Component, signal, OnInit, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser, NgIf } from '@angular/common';
import { Router } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { ReactiveFormsModule, FormControl, FormGroup, Validators } from '@angular/forms';

@Component({
  selector: 'app-admin-login',
  standalone: true,
  imports: [ReactiveFormsModule, NgIf],
  templateUrl: './admin-login.html',
  styleUrl: './admin-login.css'
})
export class AdminLogin implements OnInit {
  loginForm = new FormGroup({
    email: new FormControl('', [Validators.required, Validators.email]),
    password: new FormControl('', Validators.required)
  });

  errorMessage = signal('');
  isLoading = signal(false);

  constructor(
    private apiService: ApiService,
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {}

  ngOnInit() {
    // Si déjà connecté, rediriger directement vers le dashboard
    if (this.apiService.getToken()) {
      this.router.navigate(['/admin']);
      return;
    }
    // Préchauffe l'API Render dès l'ouverture de /login pour éviter un 504 au submit
    if (isPlatformBrowser(this.platformId)) {
      this.apiService.getSettings().subscribe({ error: () => {} });
    }
  }

  onSubmit() {
    if (this.loginForm.invalid) return;

    this.isLoading.set(true);
    this.errorMessage.set('');

    const credentials = this.loginForm.value as { email: string; password: string };

    this.apiService.login(credentials).subscribe({
      next: (res) => {
        this.apiService.setToken(res.token);
        this.router.navigate(['/admin']);
      },
      error: (err) => {
        const status = err?.status;
        if (status === 504 || status === 502 || status === 503 || status === 0) {
          this.errorMessage.set('Le serveur API démarre (cold start Render). Patiente quelques secondes puis réessaie.');
        } else {
          this.errorMessage.set('Identifiants invalides.');
        }
        this.isLoading.set(false);
      }
    });
  }
}
