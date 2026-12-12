<?php

namespace App\Listeners;

use App\Events\ArticlePublished;
use App\Models\Subscriber;
use App\Mail\NewsletterMail;
use App\Services\MailSender;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Support\Facades\Log;

class SendNewsletterToSubscribers implements ShouldQueue
{
    use InteractsWithQueue;

    public function handle(ArticlePublished $event): void
    {
        $sender = app(MailSender::class);
        $subscribers = Subscriber::where('status', 'active')->get();

        foreach ($subscribers as $subscriber) {
            try {
                $sender->send($subscriber->email, new NewsletterMail($event->article));
            } catch (\Throwable $e) {
                // Un échec d'envoi ne doit pas empêcher la publication de l'article
                Log::error('Newsletter email failed for a subscriber: ' . $e->getMessage());
            }
        }
    }
}
