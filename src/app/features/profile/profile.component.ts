import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { ShellComponent } from '../../shared/components/shell/shell.component';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, ShellComponent],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss',
})
export class ProfileComponent {}
