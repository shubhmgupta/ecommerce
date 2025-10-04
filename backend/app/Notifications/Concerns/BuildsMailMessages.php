<?php

namespace App\Notifications\Concerns;

trait BuildsMailMessages
{
    /**
     * Build a standard MailMessage with provided pieces.
     *
     * @param string $subject
     * @param string|null $greeting
     * @param array $lines
     * @param string|null $actionText
     * @param string|null $actionUrl
     * @param string|null $salutation
     * @return \Illuminate\Notifications\Messages\MailMessage
     */
    protected function buildStandardMail(string $subject, ?string $greeting = null, array $lines = [], ?string $actionText = null, ?string $actionUrl = null, ?string $salutation = null)
    {
        $mail = new \Illuminate\Notifications\Messages\MailMessage();
        $mail->subject($subject);

        if ($greeting) {
            $mail->greeting($greeting);
        }

        foreach ($lines as $line) {
            $mail->line($line);
        }

        if ($actionText && $actionUrl) {
            $mail->action($actionText, $actionUrl);
        }

        if ($salutation) {
            $mail->salutation($salutation);
        }

        return $mail;
    }
}
