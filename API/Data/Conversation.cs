using Microsoft.AspNetCore.Identity;

namespace Dot.Data;

public sealed class Conversation
{
    public Guid Id { get; set; }
    public required string OwnerId { get; set; }
    public IdentityUser Owner { get; set; } = null!;
    public DateTimeOffset UpdatedAt { get; set; }
    public List<ConversationTurn> Turns { get; set; } = [];
}

public sealed class ConversationTurn
{
    public long Id { get; set; }
    public Guid ConversationId { get; set; }
    public Guid RequestId { get; set; }
    public required string Prompt { get; set; }
    public string? Answer { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? AnsweredAt { get; set; }
}
