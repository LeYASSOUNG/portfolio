<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Message;
use Illuminate\Http\Request;
use Illuminate\Mail\Mailable;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use App\Mail\ContactMessageReceived;

class MessageController extends Controller
{
    public function index()
    {
        // On renvoie les messages (potentiellement protéger cette route)
        return response()->json(Message::latest()->get());
    }
    public function store(Request $request)
    {
        // Protection Honeypot : les robots remplissent souvent tous les champs cachés
        if (!empty($request->input('_gotcha')) || !empty($request->input('website'))) {
            // Rejet silencieux : on fait croire au bot que le message est parti sans polluer la BDD ni envoyer d'email
            return response()->json(['success' => true, 'message' => 'Message envoyé avec succès.'], 200);
        }

        $validated = $request->validate([
            'name' => 'required|string|min:2|max:255',
            'email' => 'required|email|max:255',
            'subject' => 'nullable|string|max:255',
            'message' => 'required|string|min:5|max:5000',
        ]);

        $message = Message::create($validated);
        
        try {
            // L'adresse vers laquelle envoyer la notification (la vôtre)
            $this->sendEmail('diarrassoubayassoungo33@gmail.com', new ContactMessageReceived($message));
        } catch (\Exception $e) {
            Log::error('Contact email failed: ' . $e->getMessage());
        }

        return response()->json(['success' => true, 'message' => 'Message envoyé avec succès.', 'data' => $message], 201);
    }

    public function show(string $id)
    {
        $message = Message::findOrFail($id);
        return response()->json($message);
    }

    public function update(Request $request, string $id)
    {
        $message = Message::findOrFail($id);
        
        $validated = $request->validate([
            'is_read' => 'required|boolean',
        ]);

        $message->update($validated);
        return response()->json($message);
    }

    public function destroy(string $id)
    {
        Message::findOrFail($id)->delete();
        return response()->json(null, 204);
    }

    public function reply(Request $request, string $id)
    {
        $message = Message::findOrFail($id);
        
        $validated = $request->validate([
            'reply' => 'required|string',
        ]);

        if (!config('services.brevo.key') && config('mail.default') === 'log') {
            return response()->json([
                'success' => false,
                'error' => 'MAIL_MAILER est configuré sur "log" sur le serveur. Configurez BREVO_API_KEY (recommandé sur Render) ou MAIL_MAILER=smtp.',
            ], 500);
        }

        try {
            $this->sendEmail($message->email, new \App\Mail\MessageReply($validated['reply']));
            $message->update(['is_read' => true]);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'error' => $e->getMessage()], 500);
        }

        return response()->json(['success' => true]);
    }

    /**
     * Send an email via Brevo HTTPS API when BREVO_API_KEY is set (avoids SMTP port blocks on free hosts),
     * falling back to Laravel's default mailer otherwise.
     */
    private function sendEmail(string $to, Mailable $mailable): void
    {
        $brevoKey = config('services.brevo.key');

        if (!empty($brevoKey)) {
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

            return;
        }

        Mail::to($to)->send($mailable);
    }
}
