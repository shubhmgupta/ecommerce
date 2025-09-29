<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_register_and_login()
    {
        $payload = ['name'=>'Test','email'=>'t@example.com','password'=>'secret'];

        $this->postJson('/api/register',$payload)->assertStatus(201)->assertJsonStructure(['user'=>['id','email'],'token']);

        $this->postJson('/api/login',['email'=>'t@example.com','password'=>'secret'])->assertStatus(200)->assertJsonStructure(['user'=>['id','email'],'token']);
    }
}
