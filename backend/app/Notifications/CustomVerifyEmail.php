<?php

namespace App\Notifications;

use Illuminate\Auth\Notifications\VerifyEmail as VerifyEmailBase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Facades\Config;

class CustomVerifyEmail extends VerifyEmailBase
{
    /**
     * Get the verification URL for the given notifiable.
     *
     * @param  mixed  $notifiable
     * @return string
     */
    protected function verificationUrl($notifiable)
    {
        // Generate the signed backend URL (auth verification route) and extract the query string
        $signedBackendUrl = URL::temporarySignedRoute(
            'verification.verify',
            Carbon::now()->addMinutes(Config::get('auth.verification.expire', 60)),
            [
                'id' => $notifiable->getKey(),
                'hash' => sha1($notifiable->getEmailForVerification()),
            ]
        );

        $query = parse_url($signedBackendUrl, PHP_URL_QUERY) ?: '';

        // Use configured frontend URL (env APP_FRONTEND_URL or app.frontend_url); ensure no trailing slash
        $frontend = rtrim(config('app.frontend_url', env('APP_FRONTEND_URL', 'http://localhost:5173')), '/');

        // Compose clean frontend verification path using the notifiable id and hash
        $id = $notifiable->getKey();
        $hash = sha1($notifiable->getEmailForVerification());

        $frontendVerificationUrl = $frontend . '/email/verify/' . rawurlencode($id) . '/' . rawurlencode($hash);
        if ($query !== '') {
            $frontendVerificationUrl .= '?' . $query;
        }

        return $frontendVerificationUrl;
    }

    /**
     * Get the mail representation of the notification.
     *
     * @param  mixed  $notifiable
     * @return \Illuminate\Notifications\Messages\MailMessage
     */
    public function toMail($notifiable)
    {
        $verificationUrl = $this->verificationUrl($notifiable);

        return $this->buildMailMessage($verificationUrl);
    }

    /**
     * Get the verify email notification mail message for the given URL.
     *
     * @param  string  $url
     * @return \Illuminate\Notifications\Messages\MailMessage
     */
    protected function buildMailMessage($url)
    {
        return (new \Illuminate\Notifications\Messages\MailMessage)
            ->subject('Verify Email Address - ' . config('app.name'))
            ->greeting('Hello!')
            ->line('Please click the button below to verify your email address.')
            ->action('Verify Email Address', $url)
            ->line('If you did not create an account, no further action is required.')
            ->line('This verification link will expire in 60 minutes.')
            ->salutation('Thank you for using ' . config('app.name') . '!');
    }
}