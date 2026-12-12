<?php

namespace App\Services;

use Illuminate\Mail\Mailable;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;

/**
 * Envoi d'e-mails : API HTTPS Brevo si BREVO_API_KEY est défini
 * (les ports SMTP sont bloqués sur Render Free), sinon mailer Laravel par défaut.
 */
class MailSender
{
    public function send(string $to, Mailable $mailable): void
    {
        $brevoKey = config('services.brevo.key');

        if (empty($brevoKey)) {
            Mail::to($to)->send($mailable);
            return;
        }

        $fromAddress = config('mail.from.address');
        if (empty($fromAddress) || $fromAddress === 'hello@example.com') {
            throw new \RuntimeException('MAIL_FROM_ADDRESS doit être configuré avec votre adresse email vérifiée sur Brevo.');
        }

        $response = Http::withHeaders([
            'api-key' => $brevoKey,
            'accept' => 'application/json',
        ])->timeout(15)->post('https://api.brevo.com/v3/smtp/email', [
            'sender' => [
                'name' => config('mail.from.name', 'Portfolio'),
                'email' => $fromAddress,
            ],
            'to' => [
                ['email' => $to],
            ],
            'subject' => $mailable->envelope()->subject ?? config('app.name', 'Portfolio'),
            'htmlContent' => $mailable->render(),
        ]);

        if (!$response->successful()) {
            throw new \RuntimeException('Brevo API error (' . $response->status() . '): ' . $response->body());
        }
    }
}
