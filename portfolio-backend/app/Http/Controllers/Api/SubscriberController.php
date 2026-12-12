<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\BroadcastNewsletter;
use App\Models\Subscriber;
use App\Services\MailSender;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class SubscriberController extends Controller
{
    public function subscribe(Request $request)
    {
        $validated = $request->validate([
            'email' => 'required|email'
        ]);

        Subscriber::firstOrCreate(
            ['email' => $validated['email']],
            ['status' => 'active']
        );

        return response()->json(['status' => 'success']);
    }

    public function index()
    {
        return response()->json(Subscriber::orderBy('created_at', 'desc')->get());
    }

    public function destroy(int $id)
    {
        $subscriber = Subscriber::findOrFail($id);
        $subscriber->delete();
        return response()->json(['status' => 'deleted']);
    }

    public function sendNewsletter(Request $request)
    {
        $validated = $request->validate([
            'subject' => 'required|string|max:255',
            'body' => 'required|string|max:20000'
        ]);

        $sender = app(MailSender::class);
        $subscribers = Subscriber::where('status', 'active')->get();
        $sent = 0;
        $failed = 0;
        $lastError = null;

        foreach ($subscribers as $subscriber) {
            try {
                $sender->send($subscriber->email, new BroadcastNewsletter($validated['subject'], $validated['body']));
                $sent++;
            } catch (\Throwable $e) {
                $failed++;
                $lastError = $e->getMessage();
                Log::error('Newsletter broadcast failed for a subscriber: ' . $e->getMessage());
            }
        }

        if ($sent === 0 && $failed > 0) {
            return response()->json([
                'message' => 'Aucun e-mail envoyé. ' . $lastError,
                'sent' => 0,
                'failed' => $failed,
            ], 500);
        }

        return response()->json([
            'message' => 'Newsletter envoyée à ' . $sent . ' abonné(s)' . ($failed ? ' (' . $failed . ' échec(s))' : ''),
            'sent' => $sent,
            'failed' => $failed,
        ]);
    }
}
