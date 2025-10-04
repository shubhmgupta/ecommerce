<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;
use Illuminate\Notifications\Messages\MailMessage;
use App\Notifications\Concerns\BuildsMailMessages;

class OrderStatusNotification extends Notification
{
    use BuildsMailMessages;

    protected $subject;
    protected $greeting;
    protected $lines = [];
    protected $actionText;
    protected $actionUrl;

    public function __construct(string $subject, ?string $greeting = null, array $lines = [], ?string $actionText = null, ?string $actionUrl = null)
    {
        $this->subject = $subject;
        $this->greeting = $greeting;
        $this->lines = $lines;
        $this->actionText = $actionText;
        $this->actionUrl = $actionUrl;
    }

    public function via($notifiable)
    {
        return ['mail'];
    }

    public function toMail($notifiable)
    {
        return $this->buildStandardMail(
            $this->subject,
            $this->greeting,
            $this->lines,
            $this->actionText,
            $this->actionUrl,
            'Thanks,' . PHP_EOL . config('app.name')
        );
    }
}
