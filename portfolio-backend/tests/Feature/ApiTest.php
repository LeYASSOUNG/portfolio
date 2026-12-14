<?php

namespace Tests\Feature;

use App\Models\Article;
use App\Models\Certificate;
use App\Models\Experience;
use App\Models\Message;
use App\Models\Project;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class ApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_projects_endpoint_returns_success_and_caches_data(): void
    {
        Project::create([
            'title' => 'Portfolio Angular',
            'description' => 'Super portfolio moderne',
            'link' => 'https://example.com',
            'github' => 'https://github.com/LeYASSOUNG/portfolio',
        ]);

        $response = $this->getJson('/api/projects');

        $response->assertStatus(200)
            ->assertJsonCount(1)
            ->assertJsonFragment(['title' => 'Portfolio Angular']);
    }

    public function test_skills_endpoint_returns_skills_list(): void
    {
        Skill::create([
            'name' => 'Angular',
            'category' => 'Frontend',
            'level' => 90,
        ]);

        $response = $this->getJson('/api/skills');

        $response->assertStatus(200)
            ->assertJsonCount(1)
            ->assertJsonFragment(['name' => 'Angular']);
    }

    public function test_experiences_endpoint_returns_experiences_list(): void
    {
        Experience::create([
            'title' => 'Lead Développeur Full Stack',
            'company' => 'Yass Digital Lab',
            'start_date' => '2024-01-01',
            'description' => 'Conception de solutions web',
        ]);

        $response = $this->getJson('/api/experiences');

        $response->assertStatus(200)
            ->assertJsonCount(1)
            ->assertJsonFragment(['company' => 'Yass Digital Lab']);
    }

    public function test_contact_form_saves_message_and_sends_email(): void
    {
        Mail::fake();

        $payload = [
            'name' => 'Recruteur Tech',
            'email' => 'recruteur@company.com',
            'subject' => 'Proposition de mission',
            'message' => 'Bonjour Yassoungo, votre profil nous intéresse beaucoup !',
        ];

        $response = $this->postJson('/api/messages', $payload);

        $response->assertStatus(201)
            ->assertJson(['success' => true]);

        $this->assertDatabaseHas('messages', [
            'email' => 'recruteur@company.com',
        ]);

        Mail::assertSent(\App\Mail\ContactMessageReceived::class);
    }

    public function test_contact_form_honeypot_silently_drops_spambots(): void
    {
        Mail::fake();

        $botPayload = [
            'name' => 'Spam Bot',
            'email' => 'spambot@spam.com',
            'subject' => 'Buy cheap links',
            'message' => 'Spam spam spam http://spam.xyz',
            '_gotcha' => 'I am a hidden bot input',
        ];

        $response = $this->postJson('/api/messages', $botPayload);

        // Réponse 200 feinte sans erreur pour tromper le bot
        $response->assertStatus(200)
            ->assertJson(['success' => true]);

        // Rien ne doit être stocké en base
        $this->assertDatabaseMissing('messages', [
            'email' => 'spambot@spam.com',
        ]);

        // Aucun mail ne doit être envoyé
        Mail::assertNothingSent();
    }

    public function test_contact_form_validates_required_fields(): void
    {
        $response = $this->postJson('/api/messages', [
            'name' => '',
            'email' => 'not-an-email',
            'message' => '123', // trop court
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['name', 'email', 'message']);
    }

    public function test_login_rejects_invalid_credentials(): void
    {
        $response = $this->postJson('/api/login', [
            'email' => 'wrong@admin.com',
            'password' => 'wrongpassword',
        ]);

        $response->assertStatus(401);
    }

    public function test_certificates_require_admin_for_mutations_and_are_public_on_index(): void
    {
        Certificate::create([
            'title' => 'Introduction to Modern AI',
            'issuer' => 'Cybation',
            'issued_at' => '2026-10-01',
        ]);

        $this->getJson('/api/certificates')
            ->assertStatus(200)
            ->assertJsonCount(1)
            ->assertJsonFragment(['title' => 'Introduction to Modern AI']);

        // Unauthenticated creation must be rejected
        $this->postJson('/api/certificates', [
            'title' => 'Hack Cert',
            'issuer' => 'Evil',
        ])->assertStatus(401);

        // Guestbook-only token must be forbidden from admin routes
        $guest = User::factory()->create();
        $guestToken = $guest->createToken('guest', ['guestbook'])->plainTextToken;
        $this->withHeader('Authorization', "Bearer {$guestToken}")
            ->postJson('/api/certificates', ['title' => 'Hack', 'issuer' => 'Evil'])
            ->assertStatus(403);

        // Admin token succeeds
        $admin = User::factory()->create();
        $adminToken = $admin->createToken('admin', ['admin'])->plainTextToken;
        $this->withHeader('Authorization', "Bearer {$adminToken}")
            ->postJson('/api/certificates', [
                'title' => 'AWS Cloud Practitioner',
                'issuer' => 'AWS',
                'credential_url' => 'https://aws.amazon.com/verification',
            ])
            ->assertStatus(201)
            ->assertJsonFragment(['title' => 'AWS Cloud Practitioner']);
    }

    public function test_draft_articles_are_hidden_from_public_and_comments_bind_to_route_id(): void
    {
        $published = Article::create([
            'title' => 'Article Public',
            'slug' => 'article-public',
            'content' => 'Contenu public',
            'is_published' => true,
        ]);

        Article::create([
            'title' => 'Brouillon Privé',
            'slug' => 'brouillon-prive',
            'content' => 'Contenu privé',
            'is_published' => false,
        ]);

        $this->getJson('/api/articles')
            ->assertStatus(200)
            ->assertJsonCount(1)
            ->assertJsonFragment(['title' => 'Article Public']);

        $this->getJson('/api/articles/brouillon-prive')->assertStatus(404);

        // Comment route {id} must take precedence over any body article_id
        $this->postJson("/api/articles/{$published->id}/comments", [
            'article_id' => 999999,
            'author' => 'Visiteur',
            'content' => 'Très bon article !',
        ])->assertStatus(201)
          ->assertJsonFragment(['article_id' => $published->id]);
    }
}
