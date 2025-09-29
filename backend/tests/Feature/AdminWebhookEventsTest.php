<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
use App\Models\User;
use App\Models\WebhookEvent;
use App\Jobs\ProcessWebhookEvent;

class AdminWebhookEventsTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_list_and_show_and_replay_webhook_event()
    {
        $admin = User::factory()->create(['role'=>'admin']);

        $event = WebhookEvent::create(['gateway'=>'razorpay','event_id'=>'evt_admin_1','payload_hash'=>'abc','payload'=>['id'=>'evt_admin_1'],'status'=>'received']);

        // list
        $this->actingAs($admin,'sanctum')->getJson('/api/admin/webhook-events')->assertStatus(200)->assertJsonStructure(['data']);

        // show
        $this->actingAs($admin,'sanctum')->getJson('/api/admin/webhook-events/'.$event->id)->assertStatus(200)->assertJsonFragment(['event_id'=>'evt_admin_1']);

        // replay should dispatch job
        \Illuminate\Support\Facades\Bus::fake();
        $this->actingAs($admin,'sanctum')->postJson('/api/admin/webhook-events/'.$event->id.'/replay')->assertStatus(200)->assertJson(['message'=>'replayed']);
        \Illuminate\Support\Facades\Bus::assertDispatched(ProcessWebhookEvent::class);
    }
}
